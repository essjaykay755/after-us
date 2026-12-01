#!/usr/bin/env sh
# Concatenates the source parts into the single self-contained index.html
cd "$(dirname "$0")"
cat src/00-head.html src/*.js src/99-tail.html > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
