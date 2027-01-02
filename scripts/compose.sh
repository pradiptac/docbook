# Shared by deploy.sh, backup.sh, restore.sh and rollback.sh: sets `compose`
# to the same files and settings every time. Source it from the repository root.
root="$(pwd)"
env_file="${DEPLOY_ENV_FILE:-$root/.env}"
if [ ! -f "$env_file" ]; then
  echo "No env file at $env_file (BETTER_AUTH_SECRET and friends). Set DEPLOY_ENV_FILE." >&2
  exit 1
fi
compose=(docker compose --env-file "$env_file" -f infrastructure/docker/docker-compose.yml)
override="infrastructure/docker/docker-compose.override.yml"
if [ -f "$override" ]; then
  compose+=(-f "$override")
fi
compose+=(--profile prod)

web_healthy() {
  "${compose[@]}" exec -T web node -e "fetch('http://127.0.0.1:3000/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1
}

wait_for_web() {
  for _ in $(seq 1 30); do
    if web_healthy; then
      # nginx remembers the old container's address; a reload looks it up again without dropping visitors.
      "${compose[@]}" exec -T nginx nginx -s reload >/dev/null 2>&1 || true
      return 0
    fi
    sleep 2
  done
  return 1
}
