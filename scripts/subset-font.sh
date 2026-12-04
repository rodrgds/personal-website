#!/usr/bin/env bash
# Cuts Geist Serif (public/fonts/geist-serif-regular.woff2, the full font)
# to Latin, punctuation, arrows and stars, without stylistic sets or
# hinting: 47 KB to 20 KB. Characters outside it fall back to Georgia.
#
#   bash scripts/subset-font.sh
set -euo pipefail
cd "$(dirname "$0")/.."
nix shell --impure --expr 'with import (builtins.getFlake "nixpkgs") {}; python3.withPackages (ps: [ ps.fonttools ps.brotli ])' -c \
  python3 -m fontTools.subset public/fonts/geist-serif-regular.woff2 \
  --flavor=woff2 --output-file=src/fonts/geist-serif-latin.woff2 \
  --unicodes="U+0000-017F,U+0192,U+0218-021B,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0300-0308,U+0327,U+1E9E,U+2000-206F,U+2070-209F,U+20AC,U+2100-2122,U+2190-21FF,U+2212,U+2215,U+2605-2606,U+FEFF,U+FFFD" \
  --layout-features="kern,liga,ccmp,locl,case,lnum,onum,pnum,tnum,mark,mkmk" \
  --no-hinting --desubroutinize
