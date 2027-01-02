# Backups, restore and going back a version

## What runs by itself

| When | What | Kept |
|---|---|---|
| Every day after 2 am India time | The whole database, and uploaded files when they are on this server | 14 databases, 2 sets of files |
| Before every `scripts/deploy.sh` update | The whole database. If the copy fails, the update stops | 10 |
| Every Sunday | A test restore of that day's backup into a spare database | |
| Before every restore | The live database as it was | 3 |

The `docbook-backup` container does this. It starts with the next deploy; no cron job is needed. Results are in **Admin → Backups**, and Super Admins get a notice and an email when there was no good backup for 30 hours or a test restore failed.

Files are in `docbook-backups`, next to the repository folder. Change the place with `BACKUP_DIR` in `.env`, and how many are kept with `BACKUP_KEEP_DAILY`, `BACKUP_KEEP_DEPLOY` and `BACKUP_KEEP_FILES`.

Backups hold patient records and are **not encrypted**. Only the owner (root) can read them. Treat every copy like the database itself.

## Keep a copy somewhere else

A backup on the same server does not help if the server is lost. From another computer, once a day:

```bash
rsync -a --rsync-path="sudo rsync" user@your-server:/path/to/docbook-backups/ ~/doctorx-backups/
```

Or turn on daily snapshots at your hosting company. Keep a copy of the server's `.env` too, in a safe place: without `DOCBOOK_DATA_KEY` (or `BETTER_AUTH_SECRET` when that is not set), encrypted values in a backup cannot be read. Files kept in S3 are not in these backups; turn on versioning for the bucket.

## By hand

```bash
scripts/backup.sh                 # make one now
scripts/backup.sh list            # what is kept
scripts/backup.sh verify          # prove that the newest one can be restored
```

## The new version is broken

```bash
scripts/rollback.sh
```

The version before the last deploy runs again within seconds. The database stays as it is. That is right for almost every update, because updates add to the database and the older version ignores what it does not know. The next `scripts/deploy.sh` brings the newest version again, so fix `main` first.

If the older version also fails, or the update changed data wrongly, put the `deploy-...` backup from just before the update back. You lose what was saved after it.

## Put a backup back

```bash
scripts/restore.sh                                     # shows the list
scripts/restore.sh deploy-20270102-101500.dump         # the database
scripts/restore.sh files-20270102-021500.tar.gz        # uploaded files
```

The site is down while the database is restored. The script:

1. copies the live database first (`before-restore-...`);
2. loads the backup into a spare database and checks it; if that fails, the live database is not touched;
3. swaps the two, and keeps the replaced one as `docbook_old` until the next restore;
4. brings the tables up to the running version and starts the site.

Uploaded files are added back; files that came later are kept.
