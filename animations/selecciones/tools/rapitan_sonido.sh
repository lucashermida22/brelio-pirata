#!/bin/sh
# Sonido de la escena de Rapitán: noche (grillos y brisa) y, encima, la guitarra muy baja → media/selecciones/rapitan.mp3
#   python3 galletas_noche.py --dur 26 --sale /tmp/noche.wav      la guitarra: suena dos veces, en la llegada y, con más aire, cuando se abre el cielo
#   sh rapitan_sonido.sh noche.mp3 /tmp/noche.wav [salida.mp3]    noche.mp3: toma de ambiente de ElevenLabs, 28 s, sin nada delante
# Empieza y acaba en silencio total: la noche entra con la imagen y se va con ella.
set -e
aqui=$(cd "$(dirname "$0")" && pwd)
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "
[0:a]aresample=44100,highpass=f=90,volume=8dB,atrim=0:27.8,asetpts=PTS-STARTPTS,asplit=3[a][b][c];
[a][b]acrossfade=d=3:c1=qsin:c2=qsin[ab];[ab][c]acrossfade=d=3:c1=qsin:c2=qsin,atrim=0:52.6,afade=t=in:d=3.2:curve=qsin,afade=t=out:st=48.8:d=3.5:curve=qsin[n];
[1:a]aresample=44100,volume=3dB,atrim=0:26,asetpts=PTS-STARTPTS,afade=t=out:st=23.4:d=2.3,asplit=2[g][h];
[g]adelay=1000:all=1[g1];[h]volume=1dB,aecho=.85:.55:170|390|710:.32|.22|.14,adelay=25600:all=1[g2];
[n][g1][g2]amix=inputs=3:normalize=0,alimiter=limit=.8:level=0,apad=whole_dur=52.6,atrim=0:52.6,afade=t=out:st=51:d=1.4[s]" \
 -map "[s]" -map_metadata -1 -c:a libmp3lame -b:a 160k "${3:-$aqui/../../../media/selecciones/rapitan.mp3}"
