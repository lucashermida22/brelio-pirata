#!/bin/sh
# Compila el dragón nativo. Necesita Blood 0.0.19 y las Command Line Tools de Xcode.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
[ -e dragon.pak ] || ln -s ../dragon.pak dragon.pak
time blood build dragon.main --release -o dragon 2>&1 || time blood build dragon.main -o dragon
ls -l dragon
