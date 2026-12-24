#!/usr/bin/env bash
# Puts the catalog in public/catalog on the `catalog` branch, next to the two before it: pages opened
# yesterday still find their files. The branch is always a single commit, so the repository does not
# grow every day.
set -euo pipefail

keep=2
site=$(mktemp -d)
trap 'rm -rf "$site"' EXIT
remote="https://x-access-token:${GH_TOKEN:?}@github.com/${REPOSITORY:?}.git"

if ! git clone --quiet --depth 1 --branch catalog "$remote" "$site" 2>/dev/null; then
  git init --quiet "$site"
fi
version=$(node -p "require('./public/catalog/manifest.json').version")
touch "$site/versions"
{ echo "$version"; grep -vx "$version" "$site/versions" || true; } | head -n $((keep + 1)) > "$site/versions.new"
mv "$site/versions.new" "$site/versions"

for folder in "$site"/*/; do
  name=$(basename "$folder")
  grep -qx "$name" "$site/versions" || rm -rf "$folder"
done
rm -rf "${site:?}/$version"
cp -r "public/catalog/$version" public/catalog/manifest.json public/catalog/health.json "$site/"
# Vercel would try to build this branch as if it were the site.
echo '{ "git": { "deploymentEnabled": false } }' > "$site/vercel.json"
echo 'Radio catalog, rebuilt every day by .github/workflows/catalog.yml. Do not edit by hand.' > "$site/README.md"

cd "$site"
git checkout --quiet --orphan next
git add -A
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit --quiet -m "Catalog $version"
git push --quiet --force "$remote" next:catalog
echo "Published $version"
