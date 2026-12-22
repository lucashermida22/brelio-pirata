"""Baja los datos públicos con los que se genera Jaca (ana/jaca.js). Uso: python ana_jaca_datos.py /carpeta
Foto aérea PNOA de agosto de 2024 y relieve MDT05/MDT25/MDT200: CC BY 4.0 scne.es (Instituto Geográfico Nacional).
Edificios y árboles: © colaboradores de OpenStreetMap (ODbL), a través de Overture Maps."""
import os, sys, subprocess, concurrent.futures as cf
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
D = sys.argv[1]; os.makedirs(D, exist_ok=True)
FOTO = 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25830&FORMAT=image/jpeg'
MDT = 'https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&FORMAT=image/tiff'
T = [(f'o_{i}_{j}.jpg', f'{FOTO}&BBOX={700600+i*1000},{4714600+j*1000},{701600+i*1000},{4715600+j*1000}&WIDTH=4000&HEIGHT=4000') for i in range(2) for j in range(2)]
T += [('mid.jpg', FOTO + '&BBOX=699500,4714700,702500,4717700&WIDTH=4000&HEIGHT=4000'), ('far.jpg', FOTO + '&BBOX=694000,4702000,710000,4718000&WIDTH=4000&HEIGHT=4000'),
      ('mdt5.tif', MDT + '&COVERAGEID=Elevacion25830_5&SUBSET=x(698000,705000)&SUBSET=y(4712000,4720000)'), ('mdt_far.tif', MDT + '&COVERAGEID=Elevacion25830_25&SUBSET=x(693000,711000)&SUBSET=y(4701000,4719000)'),
      ('mdt_out.tif', MDT + '&COVERAGEID=Elevacion25830_200&SUBSET=x(670000,740000)&SUBSET=y(4670000,4740000)')]
with cf.ThreadPoolExecutor(4) as e: list(e.map(lambda t: subprocess.run(['curl', '-sf', '--retry', '4', '-m', '120', '-o', f'{D}/{t[0]}', t[1]], check=True), T))

# Overture Maps: solo los trozos de los ficheros que tocan Jaca
S = fs.S3FileSystem(anonymous=True, region='us-west-2', **({'proxy_options': os.environ['HTTPS_PROXY']} if os.environ.get('HTTPS_PROXY') else {}))
R, B = 'overturemaps-us-west-2/release/2026-12-16.0/', (-0.572, 42.556, -0.530, 42.586)
def trozo(p):
    f = pq.ParquetFile(S.open_input_file(p)); m = f.metadata; ix = {m.schema.column(i).path: i for i in range(m.num_columns)}; g = []
    for r in range(m.num_row_groups):
        s = lambda k: m.row_group(r).column(ix['bbox.' + k]).statistics
        if s('xmin').min <= B[2] and s('xmax').max >= B[0] and s('ymin').min <= B[3] and s('ymax').max >= B[1]: g.append(r)
    if not g: return None
    t = f.read_row_groups(g); b = t['bbox'].combine_chunks(); F = b.field
    return t.filter(pc.and_(pc.and_(pc.less_equal(F('xmin'), B[2]), pc.greater_equal(F('xmax'), B[0])), pc.and_(pc.less_equal(F('ymin'), B[3]), pc.greater_equal(F('ymax'), B[1]))))
for th in ['theme=buildings/type=building', 'theme=buildings/type=building_part', 'theme=base/type=land']:
    L = [x.path for x in S.get_file_info(fs.FileSelector(R + th, recursive=True)) if x.path.endswith('.parquet')]
    with cf.ThreadPoolExecutor(24) as e: Q = [t for t in e.map(trozo, L) if t is not None and len(t)]
    pq.write_table(pa.concat_tables(Q, promote_options='permissive'), f"{D}/{th.replace('/', '_')}.parquet")
