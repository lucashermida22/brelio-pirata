import io,re,urllib.request,time
B="https://noaa-nesdis-n20-pds.s3.amazonaws.com/"
def get(u,h={}):
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=h),timeout=60).read()
        except Exception as e:
            err=e; time.sleep(1+k)
    raise err
def lista(p):
    out=[];tok=''
    while True:
        x=get(B+"?list-type=2&prefix="+p+(("&continuation-token="+urllib.request.quote(tok,safe='')) if tok else '')).decode()
        out+=list(zip(re.findall("<Key>([^<]*)",x),map(int,re.findall("<Size>(\\d+)",x))))
        m=re.search("<NextContinuationToken>([^<]*)",x)
        if not m: return out
        tok=m[1]
class R(io.RawIOBase):
    def __init__(s,k,n,bl=1<<17): s.u=B+k;s.n=n;s.p=0;s.c={};s.bl=bl
    def readable(s):return True
    def seekable(s):return True
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def tell(s):return s.p
    def readinto(s,b):
        n=min(len(b),s.n-s.p); 
        if n<=0:return 0
        i=s.p//s.bl
        if i not in s.c: s.c[i]=get(s.u,{'Range':f'bytes={i*s.bl}-{min(s.n,(i+1)*s.bl)-1}'})
        o=s.p-i*s.bl; d=s.c[i][o:o+n]; b[:len(d)]=d; s.p+=len(d); return len(d)
