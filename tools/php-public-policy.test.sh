#!/usr/bin/env bash
# Synthetic requests only, deliberately rejected before Turnstile, Brevo or mail.
set -euo pipefail
cd "$(dirname "$0")/.."
for f in public/*.php; do php -l "$f"; done
tmp="$(mktemp -d)"
php -S 127.0.0.1:4899 -t public >"$tmp/server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$tmp"' EXIT
for i in {1..30}; do
  if curl -sS -o /dev/null http://127.0.0.1:4899/robots.txt 2>/dev/null; then break; fi
  sleep .2
done
req() {
 local endpoint="$1" origin="$2" payload="$3" expected="$4"
 local actual
 actual="$(curl -sS --max-time 5 -o "$tmp/response" -w '%{http_code}' -X POST -H "Origin: $origin" -H 'Content-Type: application/json' --data-binary "$payload" "http://127.0.0.1:4899/$endpoint")"
 test "$actual" = "$expected" || { echo "$endpoint: expected $expected, got $actual"; exit 1; }
}
for endpoint in contact.php subscribe.php; do
 req "$endpoint" https://korafc.com.evil.example '{}' 403
 req "$endpoint" http://korafc.com '{}' 403
 req "$endpoint" https://korafc.com '{' 400
 req "$endpoint" https://korafc.com '{"email":[],"turnstileToken":[],"consent":true}' 422
 req "$endpoint" https://korafc.com '{"website":"bot"}' 200
 req "$endpoint" https://korafc.com "$(node -e 'process.stdout.write(JSON.stringify({message:"x".repeat(13000)}))')" 413
done
echo 'PHP public form origin, request size, malformed field and honeypot checks passed.'
