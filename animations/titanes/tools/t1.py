import sys; sys.path.insert(0,'/home/claude/tit')
from mh import *
V=morph({'macrodetails/caucasian-male-young':1,'macrodetails/universal-male-young-averagemuscle-averageweight':1})
b=G=='body'; vb=V[np.unique(F[b])]; print(vb.min(0),vb.max(0),b.sum())
J=joints(V); print({k:J[SK['bones'][k]['head']].round(2).tolist() for k in['root','spine05','spine04','spine03','spine02','spine01','neck01','head','jaw','upperarm01.L','lowerarm01.L','wrist.L','upperleg01.L','lowerleg01.L','foot.L','eye.L']})
for g in set(G): 
    if 'joint' not in g: q=np.unique(F[G==g]); print(g,len(q),V[q].min(0).round(2),V[q].max(0).round(2), WO[q].sum(0).argmax())
