#!/usr/bin/env bash
# Checks sign-up, booking, payment, video visit, prescription and lab booking
# in a real browser before a deploy. Needs only Docker:
#
#   scripts/test-paths.sh                          test this copy of the code
#   scripts/test-paths.sh && scripts/deploy.sh     deploy only if it passes
#
# Everything runs in throw-away containers with a database of their own. The
# live site, its database and .env are not used. With Node and PostgreSQL on
# the computer, `pnpm test:paths` does the same and is quicker.
set -euo pipefail
cd "$(dirname "$0")/.."

version="$(sed -n "s/^  '@playwright\/test@\([0-9.]*\)'.*/\1/p" pnpm-lock.yaml | head -1)"
image="mcr.microsoft.com/playwright:v${version:?no Playwright version in pnpm-lock.yaml}-noble"
run="doctorx-paths-$$"
report="$PWD/apps/web/playwright-report"
mkdir -p "$report"

clean() {
  docker rm -f "$run-site" "$run-db" >/dev/null 2>&1 || true
  docker network rm "$run" >/dev/null 2>&1 || true
}
trap clean EXIT
trap 'exit 130' INT TERM

docker network create "$run" >/dev/null
docker run -d --name "$run-db" --network "$run" --network-alias db --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=docbook postgres:16-alpine >/dev/null
for _ in $(seq 60); do
  docker exec "$run-db" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done

# Only the project's own files go in: no .env, uploads or old builds. Nothing
# is installed or built in this folder.
git ls-files -co --exclude-standard -z | tar --null --ignore-failed-read -T - -cf - 2>/dev/null |
  docker run --rm -i --init --ipc=host --name "$run-site" --network "$run" \
    -v "$report:/report" -v doctorx-paths-packages:/packages ${TEST_PATHS_DOCKER_ARGS:-} \
    -e DATABASE_URL=postgresql://postgres@db:5432/docbook -e CI=1 \
    "$image" bash -euo pipefail -c '
      mkdir /site && cd /site && tar -xf -
      echo "Installing packages (a few minutes the first time)…"
      npm install -g --silent "$(node -p "require(\"./package.json\").packageManager")"
      pnpm install --frozen-lockfile --store-dir /packages --filter "@docbook/web..." >/tmp/log 2>&1 || { tail -30 /tmp/log; exit 1; }
      pnpm -s db:generate >/tmp/log 2>&1 || { tail -30 /tmp/log; exit 1; }
      status=0
      node scripts/test-paths.mjs "$@" || status=$?
      find /report -mindepth 1 -delete
      cp -r apps/web/playwright-report/. /report/ 2>/dev/null || true
      exit $status
    ' paths "$@"
