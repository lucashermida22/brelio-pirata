import re,sys
s=open('/tmp/d.metal').read()
b={'M':'buffer(0)','Vs':'buffer(1)','Hu':'buffer(2)','_buffer_sizes':'buffer(3)','tEnv':'texture(0)','tSom':'texture(1)','dC':'texture(2)','dN':'texture(3)','dO':'texture(4)','tHdr':'texture(0)','sRep':'sampler(0)','sCmp':'sampler(1)'}
s=re.sub(r'(\w+) \[\[user\(fake0\)\]\]',lambda m:f'{m[1]} [[{b[m[1]]}]]',s)
assert 'fake0' not in s
open('nativo/dragon.metal','w').write('// Sale de web/dragon.wgsl con naga y herramientas/msl.py: no se edita a mano.\n'+s)
