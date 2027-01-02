#!/usr/bin/env bash
# Go back to the version that ran before the last deploy. Takes seconds: the
# earlier images are kept. The database stays as it is, because updates mostly
# add to it; see docs/BACKUPS.md for when it must go back too.
# The next scripts/deploy.sh brings the newest version again.
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/compose.sh

for name in web workers; do
  if ! docker image inspect "docbook-$name:previous" >/dev/null 2>&1; then
    echo "No earlier version of $name is kept yet. It is kept from the next deploy on." >&2
    exit 1
  fi
done
for name in web workers; do
  docker tag "docbook-$name:previous" "$(docker inspect --format '{{.Config.Image}}' "docbook-$name")"
done
"${compose[@]}" up -d --no-build --no-deps web workers
if wait_for_web; then
  echo "The earlier version is running again."
else
  echo "The earlier version started but did not answer in 60s. Check: docker logs docbook-web" >&2
  exit 1
fi
