#!/bin/bash
set -e
R=$1; S=/private/tmp/claude-501/s/037967284440/scratchpad; cd $R
export PUBLIC_ENABLE_MOCKS=true
port(){ case $1 in shell) echo 4000;; header) echo 4001;; catalog) echo 4002;; cart) echo 4003;; esac; }
for a in shell header catalog cart; do
  PUBLIC_ASSET_PREFIX=http://localhost:$(port $a)/ pnpm --filter @mp/$a build > $S/build-$a.log 2>&1
done
cat > apps/shell/dist/remotes.json <<J
{"header":{"manifest":"http://localhost:4001/mf-manifest.json"},"catalog":{"manifest":"http://localhost:4002/mf-manifest.json"},"cart":{"manifest":"http://localhost:4003/mf-manifest.json"}}
J
for a in shell header catalog cart; do
  (cd apps/$a && nohup pnpm exec rsbuild preview --port $(port $a) > $S/prev-$a.log 2>&1 & echo $! > $S/prev-$a.pid)
done
sleep 6; curl -s localhost:4000/remotes.json | head -c 80
