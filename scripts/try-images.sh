#!/usr/bin/env bash
# Runs both images against an empty database, with the memory they get in production. Values are throwaway.
set -euo pipefail
net=growai-try
clean() { docker rm -f try-db try-web try-worker try-address >/dev/null 2>&1 || true; docker network rm $net >/dev/null 2>&1 || true; }
trap 'code=$?; [ $code = 0 ] || { docker logs try-web; docker logs try-worker; } 2>&1 | tail -60; clean; exit $code' EXIT
clean
docker network create $net >/dev/null
docker run -d --name try-db --network $net -e POSTGRES_PASSWORD=try -e POSTGRES_DB=growai postgres:17 >/dev/null
url=postgresql://postgres:try@try-db:5432/growai
env=(--network $net --memory 512m --cpus 0.5 -e DATABASE_URL=$url -e DIRECT_URL=$url -e NEXTAUTH_URL=http://localhost:8080 -e NEXT_PUBLIC_APP_URL=http://localhost:8080
  -e "NEXTAUTH_SECRET=$(openssl rand -base64 32)" -e "ENCRYPTION_KEY=$(openssl rand -base64 32)")
health() { curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/api/health || true; }
until_health() { for _ in $(seq 60); do [ "$(health)" = "$1" ] && return; sleep 1; done; echo "health is $(health), expected $1"; return 1; }

until docker exec try-db pg_isready -U postgres -d growai -h 127.0.0.1 >/dev/null; do sleep 1; done
docker run -d --name try-web -p 8080:8080 "${env[@]}" growai-web >/dev/null
until_health 503; echo "web waits for the migration"
docker run --rm "${env[@]}" growai-worker npm run release
until_health 200; echo "web is ready"
docker run -d --name try-worker "${env[@]}" growai-worker >/dev/null
for _ in $(seq 60); do [ "$(docker exec try-db psql -U postgres growai -Atc 'SELECT count(*) FROM "WorkerHeartbeat"')" = 1 ] && break; sleep 1; done
[ "$(docker exec try-db psql -U postgres growai -Atc 'SELECT count(*) FROM "WorkerHeartbeat"')" = 1 ]; echo "worker is running"
curl -sf http://localhost:8080/login >/dev/null
curl -sf -X POST http://localhost:8080/api/v1/auth/register -H 'Content-Type: application/json' -d '{"name":"Try","email":"try@example.test","password":"correct-horse-battery"}' >/dev/null; echo "sign-up works"
for f in favicon.ico icon.svg apple-icon.png opengraph-image.png manifest.webmanifest icons/icon-192.png icons/maskable-512.png; do curl -sf -o /dev/null "http://localhost:8080/$f" || { echo "missing: $f"; exit 1; }; done; echo "icons are served"
# Behind the real address, sign-in must use secure cookies and send people back to that address.
address=$(sed -n 's/^ *value: \(https:.*\)/\1/p' render.yaml | sort -u); [ "$(echo "$address" | wc -l)" = 1 ]
docker run -d --name try-address -p 8081:8080 "${env[@]}" -e "NEXTAUTH_URL=$address" -e GOOGLE_CLIENT_ID=try -e GOOGLE_CLIENT_SECRET=try growai-web >/dev/null
for _ in $(seq 60); do curl -sf http://localhost:8081/api/health >/dev/null && break; sleep 1; done
curl -s -D - -o /dev/null http://localhost:8081/api/auth/csrf | grep -i '^set-cookie: __Host-next-auth.csrf-token=.*HttpOnly.*Secure.*SameSite=Lax'  | sed 's/=.*/ is a secure cookie/'
curl -s http://localhost:8081/api/auth/providers | grep -F "$address/api/auth/callback/google" >/dev/null; echo "Google returns to $address"
docker rm -f try-address >/dev/null
docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' try-web try-worker
start=$(date +%s); docker stop -t 60 try-worker >/dev/null; echo "worker stopped in $(( $(date +%s) - start ))s"
[ "$(docker inspect -f '{{.State.ExitCode}}' try-worker)" = 0 ]
