import sys; sys.path.insert(0,'/home/claude/tit')
from mh import *; from rd import *
X='expression/units/caucasian/'
base={'macrodetails/caucasian-male-young':1,'macrodetails/universal-male-young-averagemuscle-averageweight':1}
T=[{X+'mouth-corner-puller':1},{X+'mouth-retraction':1},{X+'mouth-upward-retraction':1},{X+'mouth-parling':1},{X+'mouth-part-later':1},{X+'mouth-eversion':1},{X+'mouth-depression-retraction':1},{X+'mouth-open':1},{X+'mouth-elevation':1},{X+'mouth-open':.5,X+'mouth-corner-puller':1.4,X+'mouth-upward-retraction':1,X+'mouth-depression-retraction':1},{X+'eye-@-opened-up':1.5},{X+'mouth-part-later':1,X+'mouth-upward-retraction':1.2,X+'mouth-retraction':1}]
sc=scene(1500,1000,10); b=(G=='body')
for i,t in enumerate(T):
    V=morph({**base,**t}); off=np.array([(i%4)*2.2,-(i//4)*2.6,0])
    f=F[b]; keep=(V[f][:,:,1]>6.6).all(1); mesh('b%d'%i,V+off,f[keep],sub=1)
    for g,c in(('helper-upper-teeth',(.9,.85,.7)),('helper-lower-teeth',(.8,.75,.6)),('helper-l-eye',(.9,.9,.9)),('helper-r-eye',(.9,.9,.9))): mesh(g+str(i),V+off,F[G==g],c)
shot(sc,'/home/claude/tit/a.jpg',(3.3,5.4,30),(3.3,5.4,0),ortho=9.5)
