#!/usr/bin/env bash
set -euo pipefail
printf '%s  %s\n' '5ca303c8b8b1c8d1f472f345f5311ba700b8d254672b1d636d3f05cfc5e30053' 'arena-source.tar.gz' | sha256sum -c -
tar -xzf arena-source.tar.gz --exclude=render.yaml
npm ci --ignore-scripts --no-audit --no-fund
