#!/bin/sh
# El plano del ojo, de los mapas al video. ANCHO=3840 GPU=METAL ./graba.sh carpeta-de-trabajo
# Si se corta, se repite la misma orden y sigue donde iba.
set -e
aqui=$(cd "$(dirname "$0")" && pwd); W=${1:-ojo-trabajo}; ANCHO=${ANCHO:-3840}
mkdir -p "$W/hdri" "$W/plano-$ANCHO"; cd "$W"
[ -d venv ] || { ${PYTHON:-python3.13} -m venv venv; ./venv/bin/pip install -q bpy==5.3.1 --extra-index-url https://download.blender.org/pypi/ numba scipy pillow; }
[ -s hdri/sterkspruit_falls.hdr ] || curl -fsS -o hdri/sterkspruit_falls.hdr https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/sterkspruit_falls_4k.hdr
[ -s iris.npz ] || ./venv/bin/python "$aqui/piel.py" ${MAPA:-1000}
RX=$ANCHO MUE=${MUE:-10} MALLA=500 ./venv/bin/python "$aqui/escena.py" plano "plano-$ANCHO" $(seq -s, 0 119 | sed 's/,$//')
./venv/bin/python "$aqui/une.py" "plano-$ANCHO" "v2-02-ojo-$ANCHO.mp4"
echo "$PWD/v2-02-ojo-$ANCHO.mp4"
