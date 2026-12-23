#!/bin/sh
# Compila el dragón nativo y lo deja en la carpeta de arriba como dragon-nativo. Necesita Blood 0.0.19 y las Command Line Tools de Xcode.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
# el enlace que creaba la primera versión
[ -L dragon.pak ] && rm dragon.pak
blood build dragon.main --release -o ../dragon-nativo
ls -l ../dragon-nativo
