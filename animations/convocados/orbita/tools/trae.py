import sys,re,os
from concurrent.futures import ThreadPoolExecutor as T
from s3 import *
day,h0,h1=sys.argv[1:4]; pro=sys.argv[4].split(',')
os.makedirs('v',exist_ok=True); J=[]
for p in pro:
    for k,n in lista(f'{p}/{day[:4]}/{day[4:6]}/{day[6:]}/'):
        if h0<=re.search('_t(\\d{4})',k)[1]<=h1: J.append((k,n))
def d(a):
    f='v/'+a[0].split('/')[-1]
    if not os.path.exists(f): open(f,'wb').write(get(B+a[0]))
    return f,a[1]//1000000
with T(8) as t:
    for r in t.map(d,J): print(*r)
