#!/bin/sh
# Datos públicos del fuerte de Rapitán y lo que se ve desde él. Uso: sh rapitan_datos.sh /carpeta   (después: rapitan_overture.py, rapitan_relieve.py y rapitan_fuerte.py)
cd "$1" || exit 1
F='https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25830&FORMAT=image/jpeg'
M='https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&FORMAT=image/tiff'
curl -sf -o c1.jpg "$F&BBOX=700130,4716130,704130,4720130&WIDTH=4000&HEIGHT=4000"
curl -sf -o c2.jpg "$F&BBOX=694130,4706130,710130,4722130&WIDTH=4000&HEIGHT=4000"
curl -sf -o c3.jpg "$F&BBOX=672130,4678130,732130,4738130&WIDTH=3000&HEIGHT=3000"
curl -sf -o m5.tif "$M&COVERAGEID=Elevacion25830_5&SUBSET=x(698000,706000)&SUBSET=y(4712000,4722000)"
curl -sf -o m25.tif "$M&COVERAGEID=Elevacion25830_25&SUBSET=x(684000,720000)&SUBSET=y(4700000,4736000)"
curl -sf -o m200.tif "$M&COVERAGEID=Elevacion25830_200&SUBSET=x(640000,770000)&SUBSET=y(4650000,4780000)"
