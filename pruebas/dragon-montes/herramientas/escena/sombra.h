#pragma once
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>
#include <algorithm>
typedef unsigned uint;
#define V(T,N,A) typedef T A __attribute__((ext_vector_type(N)));
V(float,2,float2) V(float,3,float3) V(float,4,float4) V(int,3,int3) V(uint,2,uint2) V(uint,4,uint4)
#undef V
struct packed_float3{float x,y,z;packed_float3(){} explicit packed_float3(float3 a):x(a.x),y(a.y),z(a.z){} explicit operator float3()const{float3 r;r.x=x;r.y=y;r.z=z;return r;}};
#define kernel
#define device
#define constant const
#define thread
using std::sqrt;using std::cos;using std::sin;using std::exp;using std::log;using std::pow;using std::log2;using std::floor;using std::acos;using std::atan2;
inline float max(float a,float b){return a>b?a:b;} inline float min(float a,float b){return a<b?a:b;}
inline float clamp(float x,float a,float b){return min(max(x,a),b);} inline float fract(float x){return x-floorf(x);} inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline float smoothstep(float a,float b,float x){x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x);}
#define F3(E) float3 r;for(int i=0;i<3;i++)r[i]=E;return r;
inline float3 mix(float3 a,float3 b,float t){return a+(b-a)*t;} inline float4 mix(float4 a,float4 b,float t){return a+(b-a)*t;}
inline float dot(float3 a,float3 b){return a.x*b.x+a.y*b.y+a.z*b.z;} inline float dot(float4 a,float4 b){return a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w;}
inline float length(float3 a){return sqrtf(dot(a,a));} inline float3 normalize(float3 a){return a/length(a);} inline float3 cross(float3 a,float3 b){return a.yzx*b.zxy-a.zxy*b.yzx;}
inline float3 exp(float3 a){F3(expf(a[i]))} inline float3 floor(float3 a){F3(floorf(a[i]))} inline float3 abs(float3 a){F3(fabsf(a[i]))} inline float abs(float a){return fabsf(a);}
inline float3 reflect(float3 d,float3 n){return d-n*(2*dot(d,n));}
namespace filter{struct L{};constexpr L linear;} namespace mip_filter{struct L{};constexpr L linear;} namespace address{struct L{};constexpr L repeat,clamp_to_edge;} namespace s_address{struct L{};constexpr L repeat;} inline float exp2(float x){return std::exp2(x);} namespace t_address{struct L{};constexpr L clamp_to_edge;}
struct sampler{template<class...A>constexpr sampler(A...){}}; struct level{float l;explicit level(float x):l(x){}};
struct Tex{int w,h;std::vector<std::vector<uint8_t>>m;const float*hdr=nullptr;};
template<class T>struct texture2d{const Tex*t;
 float4 en(int k,float2 uv)const{int w=std::max(1,t->w>>k),h=std::max(1,t->h>>k);float x=(uv.x-floorf(uv.x))*w-.5f,y=(uv.y-floorf(uv.y))*h-.5f;int a=(int)floorf(x),b=(int)floorf(y);float fx=x-a,fy=y-b;
  float4 s=(float4)(0.f);for(int i=0;i<4;i++){int c=(a+(i&1)+w)%w,d=(b+(i>>1)+h)%h;float q=((i&1)?fx:1-fx)*((i>>1)?fy:1-fy);size_t o=(size_t)(d*w+c)*4;float4 v;if(t->hdr){v.x=t->hdr[o];v.y=t->hdr[o+1];v.z=t->hdr[o+2];v.w=1;}else{const uint8_t*z=&t->m[k][o];v.x=z[0];v.y=z[1];v.z=z[2];v.w=z[3];v=v/255.f;}s+=v*q;}return s;}
 float4 sample(sampler,float2 uv,level l)const{if(t->hdr)return en(0,uv);float k=clamp(l.l,0,(float)t->m.size()-1);int i=(int)k;float f=k-i;float4 a=en(i,uv);if(f<.01f||i+1>=(int)t->m.size())return a;return mix(a,en(i+1,uv),f);}};
