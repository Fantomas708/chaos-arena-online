#!/usr/bin/env bash
set -euo pipefail
printf '%s  %s\n' '225e7c83f4fec730aa0fdf6b01c54867665f7677e5da3aba66a2a1be61ab1ab0' 'arena-source.tar.gz' | sha256sum -c -
tar -xzf arena-source.tar.gz --exclude=render.yaml
cp _render/server.cjs server/index.cjs
cp _render/match.cjs server/match.cjs
cp _render/local-mode.cjs server/local-mode.cjs
cp _render/{client,world,pro,view,campus-native,net}.js online/
cp _render/{index.html,style.css} online/
npm ci --ignore-scripts --no-audit --no-fund
