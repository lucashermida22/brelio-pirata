#include <embree4/rtcore.h>
#include <thread>
#include <atomic>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <map>
#include <chrono>
#include "sombra.h"
#pragma clang diagnostic ignored "-Wunknown-attributes"
#include "trazo_cpp.h"
#undef thread
#undef device
#undef constant
#undef kernel
template<class T>std::vector<T> lee(std::string f){std::ifstream i(f,std::ios::binary|std::ios::ate);if(!i){printf("falta %s\n",f.c_str());exit(1);}size_t n=i.tellg();std::vector<T>v(n/sizeof(T)+2);i.seekg(0);i.read((char*)v.data(),n);v.resize(n/sizeof(T));return v;}
Tex tex(std::string f,int w){Tex t;t.w=t.h=w;t.m.push_back(lee<uint8_t>(f));for(;w>8;w/=2){auto&a=t.m.back();std::vector<uint8_t>b((size_t)w*w);int h=w/2;for(int y=0;y<h;y++)for(int x=0;x<h;x++)for(int c=0;c<4;c++){size_t o=((size_t)y*2*w+x*2)*4+c;b[((size_t)y*h+x)*4+c]=(a[o]+a[o+4]+a[o+w*4]+a[o+w*4+4]+2)/4;}t.m.push_back(b);}return t;}
static RTCDevice dev;
static RTCScene malla(const void*v,size_t nv,size_t paso,const uint*i,size_t nt,RTCBuildQuality q){RTCScene s=rtcNewScene(dev);rtcSetSceneBuildQuality(s,q);if(nt>2000000)rtcSetSceneFlags(s,RTC_SCENE_FLAG_COMPACT);auto g=rtcNewGeometry(dev,RTC_GEOMETRY_TYPE_TRIANGLE);
 rtcSetSharedGeometryBuffer(g,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,v,0,paso,nv);rtcSetSharedGeometryBuffer(g,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,i,0,12,nt);rtcCommitGeometry(g);rtcAttachGeometry(s,g);rtcReleaseGeometry(g);rtcCommitScene(s);return s;}
Toque Escena::choca(float3 o,float3 d,float tm)const{Toque h;h.que=0;h.t=tm;RTCRayHit r;memset(&r,0,sizeof r);r.ray.org_x=o.x;r.ray.org_y=o.y;r.ray.org_z=o.z;r.ray.dir_x=d.x;r.ray.dir_y=d.y;r.ray.dir_z=d.z;r.ray.tfar=tm;r.ray.mask=-1;
 for(int k=0;k<2;k++){r.hit.geomID=RTC_INVALID_GEOMETRY_ID;rtcIntersect1((RTCScene)(k?at:ad),&r);if(r.hit.geomID!=RTC_INVALID_GEOMETRY_ID){h.que=k+1;h.t=r.ray.tfar;h.b.x=r.hit.u;h.b.y=r.hit.v;h.tri=r.hit.primID;}}return h;}
bool Escena::tapa(float3 o,float3 d,float tm)const{RTCRay r;memset(&r,0,sizeof r);r.org_x=o.x;r.org_y=o.y;r.org_z=o.z;r.dir_x=d.x;r.dir_y=d.y;r.dir_z=d.z;r.mask=-1;for(int k=0;k<2;k++){r.tfar=tm;rtcOccluded1((RTCScene)(k?at:ad),&r);if(r.tfar<0)return true;}return false;}
// uso: cpu carpeta plano.txt salida ; plano.txt: por linea, los numeros del Marco para cada muestra (52 float y 4 uint)
int main(int c,char**a){std::string d=a[1];dev=rtcNewDevice("threads=4");auto t0=std::chrono::steady_clock::now();auto sg=[&]{return std::chrono::duration<double>(std::chrono::steady_clock::now()-t0).count();};
 auto tv=lee<Vt>(d+"/tv.bin");auto ti=lee<uint>(d+"/ti.bin");auto dv=lee<Ve>("vb.bin");auto di=lee<uint>("/home/user/w/ib.bin");auto hu=lee<float4>("/home/user/w/h.bin");auto ci=lee<float>("cielo.bin");
 Tex T[10];std::thread th[9];for(int i=0;i<9;i++)th[i]=std::thread([&,i]{T[i<8?i:9]=i==8?tex("orto.bin",8192):i<6?tex("d"+std::to_string(i)+".bin",4096):tex(i==6?"roca.bin":"nieve.bin",2048);});for(auto&x:th)x.join();T[8].w=4096;T[8].h=2048;T[8].hdr=ci.data();
 RTCScene at=malla(tv.data(),tv.size(),16,ti.data(),ti.size()/3,RTC_BUILD_QUALITY_LOW);printf("listo %.1f s\n",sg());fflush(stdout);
 char A2[300],A3[300],A4[300];while(scanf("%299s %299s %299s",A2,A3,A4)==3){hu=lee<float4>(A4); std::vector<Vp>D(dv.size());std::vector<Marco>Q=lee<Marco>(A2);uint W=Q[0].num.x,H=Q[0].num.y;std::vector<float4>S((size_t)W*H);for(auto&x:S)x=(float4)(0.f);
 bool vu=false;std::vector<Vp>Da;Marco Mv=Q[0];std::ofstream vo;if(vu)vo.open("",std::ios::binary);
 for(auto&M:Q){Da=D;for(uint i=0;i<D.size();i++)postura(i,M,dv.data(),hu.data(),D.data());RTCScene ad=malla(D.data(),D.size(),32,di.data(),di.size()/3,RTC_BUILD_QUALITY_MEDIUM);
  Escena E{M,D.data(),di.data(),tv.data(),ti.data(),ad,at,{T},{T+1},{T+2},{T+3},{T+4},{T+5},{T+6},{T+7},{T+8},{T+9}};std::atomic<uint>y{0};std::thread q[4];
  if(vu){if(&M==&Q[0])Da=D;Antes A;A.ojo=Mv.ojo;A.ex=Mv.ex;A.ey=Mv.ey;A.ez=Mv.ez;A.tiembla=(float4)(0.f);std::vector<float>G((size_t)W*H*12);for(auto&x:q)x=std::thread([&]{for(uint j;(j=y++)<H;)for(uint i=0;i<W;i++){uint2 g;g.x=i;g.y=j;Salida r=otea(E,g,A,Da.data());float*z=&G[((size_t)j*W+i)*12];z[0]=r.luz.x;z[1]=r.luz.y;z[2]=r.luz.z;z[3]=r.hondo;z[4]=r.mueve.x;z[5]=r.mueve.y;z[6]=r.mate.x;z[7]=r.mate.y;z[8]=r.mate.z;z[9]=r.cara.x;z[10]=r.cara.y;z[11]=r.cara.z;}});for(auto&x:q)x.join();rtcReleaseScene(ad);vo.write((char*)G.data(),G.size()*4);Mv=M;continue;}
  for(auto&x:q)x=std::thread([&]{for(uint j;(j=y++)<H;)for(uint i=0;i<W;i++){uint k=j*W+i,s=mezcla(k,M.num.z);uint2 g;g.x=i;g.y=j;float3 c=E.pixel(g,s);if(!(lum(c)>=0&&lum(c)<1e6f))c=f3(0.f);S[k]+=f4(c,1.f);}});for(auto&x:q)x.join();rtcReleaseScene(ad);}
 std::ofstream(A3,std::ios::binary).write((char*)S.data(),S.size()*16);printf("%zu muestras, %.1f s\n",Q.size(),sg());fflush(stdout);}}
