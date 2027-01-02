#!/usr/bin/env bash
# Backups by hand (the daily one runs by itself; see docs/BACKUPS.md).
#
#   scripts/backup.sh               make one now
#   scripts/backup.sh list          show what is kept
#   scripts/backup.sh verify [file] prove that a backup can be restored
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/compose.sh
run=("${compose[@]}" run --rm --no-deps -T backup)

case "${1:-now}" in
  now)
    "${run[@]}" once manual
    "${run[@]}" files
    ;;
  list) "${run[@]}" list ;;
  verify) "${run[@]}" verify "${2:-}" ;;
  *)
    echo "Use: scripts/backup.sh [list | verify [file]]" >&2
    exit 1
    ;;
esac
