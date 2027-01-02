#!/usr/bin/env bash
# Put a backup back. The site is down while the database is restored.
#
#   scripts/restore.sh deploy-20270102-101500.dump    the database
#   scripts/restore.sh files-20270102-021500.tar.gz   uploaded files
#   scripts/restore.sh --yes <file>                   do not ask
#
# Everything saved after the backup was made is lost from the live database.
# A copy of the live database is made first (before-restore-...).
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/compose.sh
run=("${compose[@]}" run --rm --no-deps -T)

yes=""
if [ "${1:-}" = "--yes" ]; then
  yes=1
  shift
fi
file="${1:-}"
if [ -z "$file" ]; then
  echo "Which backup?" >&2
  scripts/backup.sh list
  exit 1
fi
# A wrong name is refused here, before anything stops.
"${run[@]}" backup check "$file"
if [ -z "$yes" ]; then
  read -r -p "This replaces live data with $file. Type restore to go on: " answer
  if [ "$answer" != "restore" ]; then
    echo "Nothing was changed."
    exit 1
  fi
fi

if [[ "$file" == *.tar.gz ]]; then
  exec "${run[@]}" backup restore-files "$file"
fi

# Start the site again whatever happens: a failed restore leaves the live database as it was.
trap '"${compose[@]}" start web workers backup >/dev/null 2>&1 || true' EXIT
"${compose[@]}" stop web workers backup
"${run[@]}" backup restore "$file"
# The backup may be from an older version: bring its tables up to this one.
"${run[@]}" workers pnpm db:migrate
"${compose[@]}" start web workers backup
trap - EXIT
if wait_for_web; then
  echo "Restored $file. The site is up."
else
  echo "Restored $file, but the site did not answer in 60s. Check: docker logs docbook-web" >&2
  exit 1
fi
