#!/usr/bin/env bash
# Rebuilds public/old: the first version of the app, untouched, exported as a static site.
# Only its Next.js config changes. The result is committed, so deploys never need to run this.
set -euo pipefail

LAST_LEGACY_COMMIT=c09c4a7714b56cbc6e7ee3eff10d8cc97fd4693d
root=$(git rev-parse --show-toplevel)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

git -C "$root" archive "$LAST_LEGACY_COMMIT" | tar x -C "$work"
cat > "$work/next.config.js" <<'CONFIG'
module.exports = { output: 'export', basePath: '/old', images: { unoptimized: true } };
CONFIG

cd "$work"
npx --yes yarn@1.22.22 install --frozen-lockfile --ignore-scripts
NEXT_TELEMETRY_DISABLED=1 npx next build

rm -rf "$root/public/old"
cp -r out "$root/public/old"
rm "$root/public/old/404.html" "$root/public/old/index.txt"
