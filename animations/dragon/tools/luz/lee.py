import gzip,json,struct,numpy as np
def valle(D):
    b=gzip.open(D+'/valle.pack').read(); n=struct.unpack('<I',b[4:8])[0]; C=json.loads(b[8:8+n]); nv,ni=C['nv'],C['ni']; o=8+n
    VB=np.frombuffer(b,np.uint8,nv*20,o).reshape(nv,20); I=np.frombuffer(b,np.uint32,ni,o+nv*20).reshape(-1,3).astype(np.int32)
    V=(VB[:,:6].copy().view(np.uint16).reshape(nv,3)/65535.*np.array(C['s'])+np.array(C['lo'])).astype(np.float32)
    q=VB[:,8:12].copy().view(np.int16).reshape(nv,2)/32767.
    y=1-np.abs(q).sum(1); t=np.maximum(-y,0); N=np.stack([q[:,0]-np.sign(q[:,0])*t,y,q[:,1]-np.sign(q[:,1])*t],1); N/=np.linalg.norm(N,axis=1,keepdims=True)
    return C,V,N.astype(np.float32),I,VB
