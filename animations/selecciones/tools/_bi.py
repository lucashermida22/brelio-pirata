import sys;sys.path.insert(0,'tools')
import sagrada_dentro as s,numpy as np,subprocess
if len(sys.argv)>1:
  i=int(sys.argv[1]);j=int(sys.argv[2]);M=s.Malla();L=s.huecos_nave()[i:j];s.muro(M,L,(-3.75,0,3.75,30.4));print('ok');sys.exit()
for i in range(0,50,5):
  r=subprocess.run([sys.executable,__file__,str(i),str(i+5)],capture_output=True,text=True);print(i,r.stdout.strip(),r.returncode)
