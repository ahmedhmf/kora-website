#!/usr/bin/env bash
# Publish only the already-validated ZIP, never the source tree or server secrets.
set -euo pipefail

archive="${1:?Usage: publish-hostinger.sh ZIP SOURCE_COMMIT}"
source_sha="${2:?Missing source commit}"
archive="$(realpath "$archive")"

git config user.name "github-actions[bot]"
git config user.email "github-actions[bot]@users.noreply.github.com"

tmp="$(mktemp -d)"
target="$tmp/production"
source_dir="$tmp/website"
cleanup() {
  if [[ -f "$target/.git" ]]; then
    git worktree remove --force "$target" || true
  fi
  rm -rf "$tmp"
}
trap cleanup EXIT
mkdir -p "$source_dir"
unzip -q "$archive" -d "$source_dir"

for path in index.html index.csr.html .htaccess ar/index.html privacy-policy/index.html legal-information/index.html sitemap.xml robots.txt 404.html contact.php subscribe.php turnstile-sitekey.php checkout-sitekey.php payment-return.php track-order.html track-order.js recover-cart.html recover-cart.js account-link.html account-link.js support-link.html support-link.js; do
  test -f "$source_dir/$path"
done
test -d "$source_dir/assets"

# Never publish local PHP credentials or a Git directory, even if an archive
# is accidentally assembled with them. PHP reads these keys outside public_html.
if find "$source_dir" \( -name .git -o -name brevo-keys.php -o -name turnstile-keys.php -o -name '.env' -o -name '.env.*' \) -print -quit | grep -q .; then
  echo "Refusing to publish an archive containing repository metadata or credentials." >&2
  exit 1
fi

# Distinguish a missing production branch (exit 2) from a network/auth failure.
if git ls-remote --exit-code --heads origin refs/heads/production >/dev/null; then
  git fetch --no-tags origin refs/heads/production
  git worktree add --detach "$target" FETCH_HEAD
  git -C "$target" rm -r --ignore-unmatch -- .
else
  status=$?
  test "$status" -eq 2
  git worktree add --detach "$target" HEAD
  # The first snapshot has no source-code history.
  git -C "$target" switch --orphan production
fi

# Copy the archive contents (including .htaccess), not the ZIP or source files.
cp -a "$source_dir/." "$target/"
git -C "$target" add -f -A

if git -C "$target" diff --cached --quiet; then
  echo "Production already contains this package."
  exit 0
fi

# Prevent a slower, superseded main build from deploying after a newer merge.
current_main="$(git ls-remote --exit-code origin refs/heads/main | cut -f1)"
if [[ "$current_main" != "$source_sha" ]]; then
  echo "Skipping outdated main build: $source_sha (current $current_main)"
  exit 0
fi

git -C "$target" commit -m "Deploy website from $source_sha"
# Fast-forward only after the first publish; no history rewrites.
git -C "$target" push origin HEAD:refs/heads/production
echo "Published validated Hostinger website from $source_sha"
