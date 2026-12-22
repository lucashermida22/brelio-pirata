#!/bin/sh
# Prepara las dos canciones que trajo Joan a partir de los ficheros originales (no están en el repositorio).
#   sh animations/selecciones/tools/canciones.sh champions-original.mp3 victoria-original.m4a
# La colocación sobre la imagen está en CANCION, en audio/audio.js: si cambias un corte de aquí, cambia allí el segundo.
set -e
M="$(cd "$(dirname "$0")/../../.." && pwd)/media/selecciones"
# cabecera de la Champions: solo las cuatro últimas frases, que es lo que suena, con los picos recogidos
ffmpeg -v error -y -i "$1" -map 0:a:0 -af "atrim=16.30:39.2,asetpts=PTS-STARTPTS,alimiter=limit=-2dB:level=0:attack=3:release=60,afade=t=in:d=0.06" -map_metadata -1 -ar 44100 -c:a libmp3lame -b:a 160k "$M/himno.mp3"
# victoria: desde dos compases antes del último estribillo (128,907 s, a 136 por minuto) hasta el final de la canción
ffmpeg -v error -y -i "$2" -map 0:a:0 -af "atrim=125.30:177.6,asetpts=PTS-STARTPTS,volume=-7.4dB,afade=t=in:d=0.05:curve=hsin,afade=t=out:st=48.6:d=3.7" -map_metadata -1 -ar 44100 -c:a libmp3lame -b:a 160k "$M/victoria.mp3"
