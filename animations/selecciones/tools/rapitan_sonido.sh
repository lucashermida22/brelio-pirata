#!/bin/sh
# Sonido de la escena de Rapitán: noche (grillos y brisa) y, encima, la guitarra muy baja → media/selecciones/rapitan.mp3
#   python3 galletas_noche.py --dur 26 --sale /tmp/noche.wav      la guitarra, a la medida de DURA en galletas/rapitan.js
#   sh rapitan_sonido.sh noche.mp3 /tmp/noche.wav [salida.mp3]    noche.mp3: toma de ambiente de ElevenLabs, 28 s, sin nada delante
# Empieza y acaba en silencio total: la noche entra con la imagen y se va con ella.
set -e
aqui=$(cd "$(dirname "$0")" && pwd)
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "
[0:a]aresample=44100,highpass=f=90,volume=8dB,atrim=0:26,asetpts=PTS-STARTPTS,afade=t=in:d=3.2:curve=qsin,afade=t=out:st=22.6:d=3.1:curve=qsin[n];
[1:a]aresample=44100,volume=3dB,atrim=0:26,asetpts=PTS-STARTPTS,afade=t=out:st=23.4:d=2.3[m];
[n][m]amix=inputs=2:normalize=0,alimiter=limit=.8:level=0,apad=whole_dur=26,atrim=0:26[s]" \
 -map "[s]" -map_metadata -1 -c:a libmp3lame -b:a 160k "${3:-$aqui/../../../media/selecciones/rapitan.mp3}"
