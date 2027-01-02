#!/usr/bin/env bash
# Runs the site in a Claude Code cloud container with a throwaway local database, so the home page
# and feeds can be checked without the owner's Mac, an .env file or any production credential.
# Usage, from the repository root: bash scripts/cloud-dev/start.sh [port]
set -euo pipefail

port="${1:-8250}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
here="$root/scripts/cloud-dev"
if [ -n "${DATABASE_URL:-}" ] || [ -e "$root/apps/web/.env" ]; then
	echo "Stop: DATABASE_URL or apps/web/.env is set. This script is only for a container without them." >&2
	exit 1
fi

# The repository needs Node 24; cloud containers start on 22.
if [ "$(node -p 'process.versions.node.split(".")[0]')" != 24 ]; then
	PATH="$(dirname "$(npx -y -p node@24 which node)"):$PATH"
	export PATH
fi
cd "$root"
HUSKY=0 pnpm install --frozen-lockfile

# A new folder and a new database every time; nothing existing is reused or removed.
work="$(mktemp -d /tmp/tradely-dev.XXXXXX)"
npm install --prefix "$work/pg" --no-audit --no-fund --silent pg@8
bin="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb | tail -1)")"
pgport=$((port + 10000))
install -d -o postgres "$work/data"
chmod 755 "$work"
runuser -u postgres -- "$bin/initdb" -D "$work/data" -A trust -U postgres >"$work/initdb.log"
runuser -u postgres -- "$bin/pg_ctl" -D "$work/data" -w -l "$work/data/server.log" \
	-o "-p $pgport -h 127.0.0.1 -k $work/data" start >/dev/null
trap 'runuser -u postgres -- "$bin/pg_ctl" -D "$work/data" -m fast stop >/dev/null' EXIT

export TRADELY_SCRATCH_PG="$work/pg/package.json"
export TRADELY_SCRATCH_URL="postgres://postgres@127.0.0.1:$pgport/postgres"
for file in packages/db/src/migrations/*.sql; do
	psql "$TRADELY_SCRATCH_URL" -q -v ON_ERROR_STOP=1 -f "$file" >/dev/null
done
node "$here/seed.mjs"

# A name that never resolves: only neon-http.mjs answers it.
export DATABASE_URL="postgres://local:local@db.tradely.test/tradely"
export TRANSLATE_POSTS=off
NODE_OPTIONS="${NODE_OPTIONS:-} --import=$here/neon-http.mjs" \
	pnpm -C apps/web exec vite dev --port "$port" --strictPort
