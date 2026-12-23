import os, sys, concurrent.futures as cf, pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
# Edificios y calles de Jaca (OpenStreetMap, ODbL, a través de Overture Maps). Uso, dentro de la carpeta de datos: python rapitan_overture.py theme=buildings/type=building  (y theme=transportation/type=segment)
S=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ['HTTPS_PROXY'])
R,B='overturemaps-us-west-2/release/2026-12-16.0/',(-0.600,42.545,-0.500,42.605)
th=sys.argv[1]
def trozo(p):
    f=pq.ParquetFile(S.open_input_file(p)); m=f.metadata; ix={m.schema.column(i).path:i for i in range(m.num_columns)}; g=[]
    for r in range(m.num_row_groups):
        s=lambda k:m.row_group(r).column(ix['bbox.'+k]).statistics
        if s('xmin').min<=B[2] and s('xmax').max>=B[0] and s('ymin').min<=B[3] and s('ymax').max>=B[1]: g.append(r)
    if not g: return None
    t=f.read_row_groups(g); b=t['bbox'].combine_chunks(); F=b.field
    return t.filter(pc.and_(pc.and_(pc.less_equal(F('xmin'),B[2]),pc.greater_equal(F('xmax'),B[0])),pc.and_(pc.less_equal(F('ymin'),B[3]),pc.greater_equal(F('ymax'),B[1]))))
L=[x.path for x in S.get_file_info(fs.FileSelector(R+th,recursive=True)) if x.path.endswith('.parquet')]
with cf.ThreadPoolExecutor(12) as e: Q=[t for t in e.map(trozo,L) if t is not None and len(t)]
t=pa.concat_tables(Q,promote_options='permissive'); pq.write_table(t,th.replace('/','_')+'.parquet'); print(th,len(t),t.column_names)
