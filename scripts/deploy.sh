#!/usr/bin/env bash
# Pull main and rebuild the production stack with a new build number.
# The footer shows v<major>.<minor>.<build>, where <build> is the number of
# commits on main, so every deploy of new code shows a higher version.
#
#   scripts/deploy.sh            # deploy origin/main
#   DEPLOY_BRANCH=x scripts/deploy.sh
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

export APP_BUILD="$(git rev-list --count HEAD)"
export APP_COMMIT="$(git rev-parse --short HEAD)"
pkg_version="$(node -p "require('./apps/web/package.json').version")"
version="${pkg_version%.*}.${APP_BUILD}"

compose=(docker compose -f infrastructure/docker/docker-compose.yml --profile prod)

echo "Building v${version} (${APP_COMMIT})"
"${compose[@]}" build

# Migrate before the new code goes live: new code reads new columns, so
# starting it first breaks pages until someone migrates by hand.
echo "Applying database migrations"
"${compose[@]}" up -d postgres redis
"${compose[@]}" run --rm --no-deps workers pnpm db:migrate

"${compose[@]}" up -d

# Wait for the new web container to answer before calling it deployed.
for i in $(seq 1 30); do
  if "${compose[@]}" exec -T web node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    echo "Deployed v${version} (${APP_COMMIT}). Next: SMOKE_BASE_URL=<site> pnpm smoke"
    exit 0
  fi
  sleep 2
done
echo "v${version} started but the health check did not pass in 60s. Check: docker logs docbook-web" >&2
exit 1
