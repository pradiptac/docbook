#!/bin/sh
# Database and file backups. Runs in the "backup" container (postgres image);
# on the server use scripts/backup.sh and scripts/restore.sh.
#
#   backup.sh daemon            one backup a day after 2 am India time, and a
#                               test restore every Sunday
#   backup.sh once <kind>       daily | manual | deploy | before-restore
#   backup.sh files             uploaded reports and photos
#   backup.sh list
#   backup.sh check <file>      is there a backup with this name?
#   backup.sh verify [file]     restore into a spare database, check, drop it
#   backup.sh restore <file>    replace the live database (stop the app first)
#   backup.sh restore-files <file>   put uploaded files back
#
# Connection: PGHOST, PGUSER, PGPASSWORD, PGDATABASE. Files are readable by
# their owner only: they hold patient records.
set -eu
umask 077

DIR="${BACKUP_PATH:-/backups}"
UPLOADS="${UPLOADS_PATH:-/data/uploads}"
KEEP_DAILY="${BACKUP_KEEP_DAILY:-14}"
KEEP_DEPLOY="${BACKUP_KEEP_DEPLOY:-10}"
KEEP_FILES="${BACKUP_KEEP_FILES:-2}"
DB="${PGDATABASE:-docbook}"
mkdir -p "$DIR"

ist() { date -u -d "@$(($(date +%s) + 19800))" "+$1"; }
say() { echo "[backup] $(ist '%d/%m/%Y %H:%M') $*"; }
die() {
  say "$*" >&2
  exit 1
}
sql() { psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }

# A row for Admin > Backups. Never fails a backup: the table may not exist yet.
record() { # kind ok file bytes message
  sql -d "$DB" -v kind="$1" -v ok="$2" -v file="$3" -v bytes="$4" -v msg="$5" >/dev/null 2>&1 <<'SQL' || true
INSERT INTO backup_run (id, kind, ok, file, bytes, message)
VALUES (gen_random_uuid()::text, :'kind', :'ok'::boolean, NULLIF(:'file', ''), NULLIF(:'bytes', '')::bigint, NULLIF(:'msg', ''));
SQL
}

# Keep the newest $2 finished files of kind $1; never touches anything else.
prune() {
  { ls -1 "$DIR" | grep -E "^$1-[0-9]{8}-[0-9]{6}\.(dump|tar\.gz)$" || true; } | sort -r | tail -n "+$(($2 + 1))" |
    while read -r old; do rm -f "${DIR:?}/${old:?}"; done
}

size() { wc -c <"$1" | tr -d ' '; }

once() {
  kind="$1"
  case "$kind" in daily | manual | deploy | before-restore) ;; *) die "Unknown kind: $kind" ;; esac
  if [ "$(sql -d "$DB" -c "select to_regclass('public.\"user\"') is not null")" != "t" ]; then
    say "The database is empty: nothing to back up yet."
    return 0
  fi
  file="$kind-$(ist '%Y%m%d-%H%M%S').dump"
  # One fixed name for unfinished work, so a run that was cut off leaves nothing behind for long.
  part="$DIR/$kind.dump.part"
  say "Writing $file"
  # The list is read back, so a cut-off file is never kept as a backup.
  if ! pg_dump -Fc -d "$DB" -f "$part" || ! pg_restore --list "$part" >"$part.list" || ! grep -q 'TABLE DATA public user ' "$part.list"; then
    record "$kind" false "" "" "The database could not be copied. See: docker logs docbook-backup"
    say "Backup failed." >&2
    return 1
  fi
  mv "$part" "$DIR/$file"
  rm -f "${DIR:?}/$kind.dump.part.list"
  record "$kind" true "$file" "$(size "$DIR/$file")" ""
  say "Done: $file ($(size "$DIR/$file") bytes)"
  prune daily "$KEEP_DAILY"
  prune deploy "$KEEP_DEPLOY"
  prune before-restore 3
  prune manual 5
}

# Uploaded reports and photos, when they are kept on this server and not in S3.
files() {
  if [ ! -d "$UPLOADS" ] || [ -z "$(ls -A "$UPLOADS" 2>/dev/null)" ]; then return 0; fi
  file="files-$(ist '%Y%m%d-%H%M%S').tar.gz"
  part="$DIR/files.tar.gz.part"
  if tar -C "$UPLOADS" -czf "$part" . && tar -tzf "$part" >/dev/null; then
    mv "$part" "$DIR/$file"
    record files true "$file" "$(size "$DIR/$file")" ""
    say "Done: $file"
    prune files "$KEEP_FILES"
  else
    record files false "" "" "Uploaded files could not be copied. See: docker logs docbook-backup"
    return 1
  fi
}

# A name from `list`, never a path.
pick() {
  case "$1" in "" | */* | .*) die "Give a file name from the list." ;; esac
  [ -f "$DIR/$1" ] || die "No such backup: $1"
}

# Load a backup into database $2 and check that it holds people and migrations.
load() {
  sql -d postgres -c "DROP DATABASE IF EXISTS \"$2\" WITH (FORCE)" -c "CREATE DATABASE \"$2\"" || return 1
  pg_restore --no-owner --exit-on-error -d "$2" "$DIR/$1" || return 1
  people="$(sql -d "$2" -c 'select count(*) from "user"')" || return 1
  if [ "$people" -lt 1 ]; then
    say "The backup holds no people."
    return 1
  fi
  [ "$(sql -d "$2" -c 'select count(*) > 0 from _prisma_migrations')" = "t" ]
}

newest() { ls -1 "$DIR" | grep -E "^(daily|manual|deploy|before-restore)-[0-9]{8}-[0-9]{6}\.dump$" | sed -E 's/^(.*)-([0-9]{8}-[0-9]{6})\.dump$/\2 &/' | sort | tail -n 1 | cut -d' ' -f2; }

verify() {
  file="${1:-$(newest)}"
  pick "$file"
  spare="${DB}_verify"
  good=1
  load "$file" "$spare" || good=""
  sql -d postgres -c "DROP DATABASE IF EXISTS \"$spare\" WITH (FORCE)"
  if [ -n "$good" ]; then
    record verify true "$file" "" "Test restore worked: $people accounts."
    say "Test restore of $file worked: $people accounts."
  else
    record verify false "$file" "" "The test restore failed."
    say "Test restore of $file FAILED." >&2
    return 1
  fi
}

# The live database is swapped only after the backup has loaded in full. The
# replaced one stays as <name>_old until the next restore.
restore() {
  pick "$1"
  once before-restore || die "Stopped: the live database could not be copied first."
  load "$1" "${DB}_restore" || die "Stopped: $1 did not load. The live database was not touched."
  sql -d postgres -c "DROP DATABASE IF EXISTS \"${DB}_old\" WITH (FORCE)" \
    -c "ALTER DATABASE \"$DB\" WITH ALLOW_CONNECTIONS false" \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB'" >/dev/null
  if ! sql -d postgres -c "BEGIN" \
    -c "ALTER DATABASE \"$DB\" RENAME TO \"${DB}_old\"" \
    -c "ALTER DATABASE \"${DB}_restore\" RENAME TO \"$DB\"" \
    -c "COMMIT"; then
    sql -d postgres -c "ALTER DATABASE \"$DB\" WITH ALLOW_CONNECTIONS true" || true
    die "Stopped: the databases could not be swapped. The live database was not changed."
  fi
  sql -d postgres -c "ALTER DATABASE \"${DB}_old\" WITH ALLOW_CONNECTIONS true"
  record restore true "$1" "" "$people accounts restored."
  say "Restored $1: $people accounts. The replaced database is kept as ${DB}_old."
}

today_file() { ls -1 "$DIR" | grep -E "^daily-$(ist %Y%m%d)-[0-9]{6}\.dump$" | tail -n 1; }

daemon() {
  say "Daily backups after 02:00 India time; the newest $KEEP_DAILY are kept in $DIR"
  trap 'exit 0' TERM INT
  while :; do
    pause=600
    if [ "$(ist %H)" -ge 2 ] && [ -z "$(today_file)" ]; then
      # A run of its own, so one failure never ends the loop; it tries again in an hour.
      if sh "$0" once daily; then
        sh "$0" files || true
        if [ "$(ist %u)" = 7 ] && [ -n "$(today_file)" ]; then sh "$0" verify "$(today_file)" || true; fi
      else
        pause=3600
      fi
    fi
    sleep "$pause" &
    wait $! || true
  done
}

case "${1:-}" in
  daemon) daemon ;;
  once) once "${2:-daily}" ;;
  files) files ;;
  list) ls -lh "$DIR" | grep -E '\.(dump|tar\.gz)$' | awk '{print $5 "\t" $NF}' || say "No backups yet." ;;
  check) pick "${2:-}" ;;
  verify) verify "${2:-}" ;;
  restore) restore "${2:-}" ;;
  restore-files)
    pick "${2:-}"
    tar -C "$UPLOADS" -xzf "$DIR/$2"
    say "Files from $2 are back. Files added since then were kept."
    ;;
  *) die "Use: daemon | once <kind> | files | list | check <file> | verify [file] | restore <file> | restore-files <file>" ;;
esac
