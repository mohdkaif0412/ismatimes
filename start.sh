#!/bin/sh
# Starts the ISMA TIMES site on this computer. Safe to run again at any time.
set -e
cd "$(dirname "$0")"
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0

command -v corepack >/dev/null || { echo "Corepack is missing. Install Node.js 24 from nodejs.org."; exit 1; }
docker info >/dev/null 2>&1 || { echo "Docker is not running. Open Docker Desktop, wait a minute, and try again."; exit 1; }

if lsof -nP -iTCP:3400 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 3400 is busy. This site may already be running: open http://localhost:3400"
  echo "If another program uses it, close that program and try again."
  exit 1
fi

if [ ! -f .env ]; then
  echo "Creating .env with new random secrets..."
  db=$(openssl rand -hex 16)
  secret=$(openssl rand -hex 32)
  umask 077
  sed -e "s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$db|" \
      -e "s|^DATABASE_URL=.*|DATABASE_URL=postgres://ismatimes:$db@127.0.0.1:5440/ismatimes|" \
      -e "s|^PAYLOAD_SECRET=.*|PAYLOAD_SECRET=$secret|" .env.example > .env
  umask 022
fi

echo "Starting the database..."
docker compose up -d --wait
echo "Checking packages..."
corepack pnpm install --frozen-lockfile
echo "Updating the database..."
corepack pnpm migrate
corepack pnpm seed
echo
echo "Website:  http://localhost:3400"
echo "Newsroom: http://localhost:3400/admin"
echo "To stop, press Control + C."
exec corepack pnpm dev
