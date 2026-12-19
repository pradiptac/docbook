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

echo "Building v${version} (${APP_COMMIT})"
docker compose -f infrastructure/docker/docker-compose.yml --profile prod up -d --build

echo "Deployed v${version} (${APP_COMMIT})."
echo "Next: apply database migrations if this release has any, then run pnpm smoke."
