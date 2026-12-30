#!/usr/bin/env bash
# Tests use a temporary local bare Git repository, not GitHub or Hostinger.
set -euo pipefail
publisher="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/publish-hostinger.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git init -q --bare "$tmp/remote.git"
git init -q -b main "$tmp/repo"
cd "$tmp/repo"
git config user.name Test
git config user.email test@example.com
echo source > source-only.txt
git add .
git commit -qm initial
git remote add origin "$tmp/remote.git"
git push -q origin main
sha="$(git rev-parse HEAD)"

mkdir -p "$tmp/web"/{assets,ar,privacy-policy,legal-information}
for f in index.html index.csr.html .htaccess ar/index.html privacy-policy/index.html legal-information/index.html sitemap.xml robots.txt 404.html contact.php subscribe.php turnstile-sitekey.php checkout-sitekey.php payment-return.php track-order.html track-order.js recover-cart.html recover-cart.js account-link.html account-link.js support-link.html support-link.js assets/test.txt; do
  echo test > "$tmp/web/$f"
done
package() {
  rm -f "$tmp/release.zip"
  (cd "$tmp/web" && zip -qr "$tmp/release.zip" .)
}
remote_git() { git --git-dir="$tmp/remote.git" "$@"; }

package
bash "$publisher" "$tmp/release.zip" "$sha"
branch="$(remote_git rev-parse production)"
remote_git cat-file -e production:.htaccess
test "$(remote_git rev-list --count production)" = 1
if remote_git cat-file -e production:source-only.txt 2>/dev/null; then exit 1; fi

bash "$publisher" "$tmp/release.zip" "$sha"
test "$(remote_git rev-parse production)" = "$branch"

rm "$tmp/web/assets/test.txt"
echo next > "$tmp/web/assets/new.txt"
package
bash "$publisher" "$tmp/release.zip" "$sha"
test "$(remote_git rev-list --count production)" = 2
if remote_git cat-file -e production:assets/test.txt 2>/dev/null; then exit 1; fi
remote_git cat-file -e production:assets/new.txt

echo stale > "$tmp/web/index.html"
package
bash "$publisher" "$tmp/release.zip" invalid-sha
test "$(remote_git rev-list --count production)" = 2

echo dummy > "$tmp/web/brevo-keys.php"
package
if bash "$publisher" "$tmp/release.zip" "$sha"; then exit 1; fi
test "$(remote_git rev-list --count production)" = 2
echo "PASS: initial publish, unchanged build, fast-forward update, old asset removal, stale build skip, rejected credential file"
