#!/bin/sh
# Step 1: bundle to single file
bunx esbuild build/server/index.js \
  --bundle \
  --platform=node \
  --target=node20 \
  --format=esm \
  --outfile=build/server-bundle/index.js \
  --external:argon2 \
  --external:ws \
  "--banner:js=import { createRequire } from 'module'; const require = createRequire(import.meta.url);" \
  --allow-overwrite

# Step 2: patch - remove circular await that deadlocks module init
# server-build.js __esm initializer calls await init_index_DDqSNSxT() while
# init_index_DDqSNSxT is already running its TLA -> __esm returns same pending
# Promise -> neither can complete. Route components are only called during
# request handling by which point init_index_DDqSNSxT has already resolved.
# The init_index_* identifier carries an esbuild content hash, so it changes on
# every code change. Match it by shape instead of hardcoding the hash.
node -e "
const fs = require('fs');
const code = fs.readFileSync('build/server-bundle/index.js', 'utf8');
const HEADER = '\"build/server/assets/server-build.js\"()';
const WINDOW = 2000;
const headerIdx = code.indexOf(HEADER);
if (headerIdx === -1) { console.error('PATCH FAIL: server-build header not found'); process.exit(1); }
const window = code.slice(headerIdx, headerIdx + WINDOW);
const match = window.match(/await\s+(init_index_[A-Za-z0-9_]+)\(\);/);
if (!match) { console.error('PATCH FAIL: circular await not found within ' + WINDOW + ' chars of header'); process.exit(1); }
const awaitIdx = headerIdx + match.index;
const patched = code.slice(0, awaitIdx) + '/* circular-dep-removed */' + code.slice(awaitIdx + match[0].length);
fs.writeFileSync('build/server-bundle/index.js', patched);
console.log('Patched: removed \`' + match[0] + '\` at offset ' + awaitIdx + ' (distance ' + match.index + ' from header)');
"
