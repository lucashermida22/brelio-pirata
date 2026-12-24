#!/bin/sh
# Compila la app y la deja en la carpeta de arriba como dragon-montes. Necesita Blood 0.0.19 y las Command Line Tools de Xcode.
set -eu
cd "$(dirname "$0")"
PATH="$HOME/.blood/bin:$PATH"
blood build montes.main --release -o ../dragon-montes
ls -l ../dragon-montes
