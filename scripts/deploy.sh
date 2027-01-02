#!/usr/bin/env bash
# Pull main and rebuild the production stack with a new build number.
# The footer shows v<major>.<minor>.<build>, where <build> is the number of
# commits on main, so every deploy of new code shows a higher version.
#
#   scripts/deploy.sh            # deploy origin/main
#   DEPLOY_BRANCH=x scripts/deploy.sh
#   DEPLOY_ENV_FILE=/path/.env scripts/deploy.sh   # default: <repo>/.env
#
# Uses the same Compose files as a plain `docker compose` run in
# infrastructure/docker: docker-compose.yml plus the server's own
# docker-compose.override.yml (HTTPS, certificates) when it exists. Leaving
# the override out recreates nginx on port 80 only and drops HTTPS.
set -euo pipefail

cd "$(dirname "$0")/.."
branch="${DEPLOY_BRANCH:-main}"

git fetch origin "$branch"
# A shallow clone can't count commits; fetch the full history once.
if [ "$(git rev-parse --is-shallow-repository)" = "true" ]; then
  git fetch --unshallow origin "$branch"
fi
git checkout "$branch"
git merge --ff-only "origin/$branch"
# Go on with the script that was just pulled, so its newest steps run now.
if [ -z "${DEPLOY_PULLED:-}" ]; then
  DEPLOY_PULLED=1 exec bash scripts/deploy.sh "$@"
fi

export APP_BUILD="$(git rev-list --count HEAD)"
export APP_COMMIT="$(git rev-parse --short HEAD)"
pkg_version="$(node -p "require('./apps/web/package.json').version")"
version="${pkg_version%.*}.${APP_BUILD}"

. scripts/compose.sh
if [ -f "$override" ]; then
  echo "Using $override"
else
  echo "Note: no $override; nginx will serve plain HTTP on port 80." >&2
fi
# Fail before building if the files or env do not add up.
"${compose[@]}" config --quiet

# Keep the version that runs now for scripts/rollback.sh, but only if it works:
# a second try after a bad deploy must not overwrite the last good one.
if web_healthy; then
  for name in web workers; do
    docker tag "$(docker inspect --format '{{.Image}}' "docbook-$name")" "docbook-$name:previous"
  done
fi

echo "Building v${version} (${APP_COMMIT})"
"${compose[@]}" build

"${compose[@]}" up -d --wait postgres redis
# No backup, no update: set -e stops here if the copy fails.
echo "Backing up the database"
"${compose[@]}" run --rm --no-deps -T backup once deploy

# Migrate before the new code goes live: new code reads new columns, so
# starting it first breaks pages until someone migrates by hand.
echo "Applying database migrations"
"${compose[@]}" run --rm --no-deps workers pnpm db:migrate

"${compose[@]}" up -d

# Wait for the new web container to answer before calling it deployed.
if wait_for_web; then
  echo "Deployed v${version} (${APP_COMMIT}). Next: SMOKE_BASE_URL=<site> pnpm smoke"
  exit 0
fi
echo "v${version} started but the health check did not pass in 60s. Check: docker logs docbook-web" >&2
echo "To go back to the version before it: scripts/rollback.sh" >&2
exit 1
