#!/bin/bash
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null && command -v npm >/dev/null || { echo 'Cần cài Node.js 22 và npm.'; exit 1; }
node -e 'if (+process.versions.node.split(".")[0] < 20) throw Error("Cần Node.js 20 trở lên")'
if [ ! -d scripts/local/node_modules ]; then npm --prefix scripts/local ci --no-fund --no-audit; fi
exec node scripts/local/start.mjs
