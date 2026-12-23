// Sale de web/dragon.wgsl con naga y herramientas/msl.py: no se edita a mano.
// language: metal3.0
#include <metal_stdlib>
#include <simd/simd.h>

using metal::uint;

struct _mslBufferSizes {
    uint size1;
    uint size2;
};

struct type_2 {
    metal::float4 inner[9];
};
struct Marco {
    metal::float4x4 vp;
    metal::float4x4 svp;
    metal::float4 cam;
    metal::float4 r;
    metal::float4 u;
    metal::float4 f;
    metal::float4 sol;
    metal::float4 esol;
    metal::float4 pose;
    type_2 sh;
};
struct Ve {
    metal::packed_float3 p;
    float u;
    metal::packed_float3 n;
    float v;
    metal::float4 t;
    metal::uint2 j;
    metal::uint2 w;
};
typedef Ve type_6[1];
typedef metal::float4 type_7[1];
struct V {
    metal::float4 s;
    metal::float3 p;
    metal::float3 n;
    metal::float4 t;
    metal::float2 uv;
    char _pad5[8];
};
struct P {
    metal::float4 s;
    metal::float2 q;
    char _pad2[8];
};

float sat(
    float x
) {
    return metal::clamp(x, 0.0, 1.0);
}

uint naga_f2u32(float value) {
    return static_cast<uint>(metal::clamp(value, 0.0, 4294967000.0));
}

metal::float3x4 matriz(
    Ve e,
    constant Marco& M,
    device type_7 const& Hu,
    constant _mslBufferSizes& _buffer_sizes
) {
    metal::float3x4 m = metal::float3x4 {};
    uint i_3 = 0u;
    metal::uint4 j = metal::uint4(e.j.x & 65535u, e.j.x >> 16u, e.j.y & 65535u, e.j.y >> 16u);
    metal::float4 w = static_cast<metal::float4>(metal::uint4(e.w.x & 65535u, e.w.x >> 16u, e.w.y & 65535u, e.w.y >> 16u)) / metal::float4(65535.0);
    float _e42 = M.pose.y;
    uint nh = naga_f2u32(_e42);
    float _e47 = M.pose.x;
    uint a = naga_f2u32(_e47) * nh;
    float _e53 = M.pose.x;
    float k_3 = metal::fract(_e53);
    uint2 loop_bound = uint2(4294967295u);
    bool loop_init = true;
    while(true) {
        if (metal::all(loop_bound == uint2(0u))) { break; }
        loop_bound -= uint2(loop_bound.y == 0u, 1u);
        if (!loop_init) {
            uint _e110 = i_3;
            i_3 = _e110 + 1u;
        }
        loop_init = false;
        uint _e59 = i_3;
        if (_e59 < 4u) {
        } else {
            break;
        }
        {
            uint _e62 = i_3;
            if (w[_e62] > 0.0) {
                uint _e66 = i_3;
                uint o = (a + j[_e66]) * 3u;
                uint q = o + (nh * 3u);
                metal::float3x4 _e74 = m;
                uint _e75 = i_3;
                metal::float4 _e79 = Hu[o];
                metal::float4 _e82 = Hu[q];
                metal::float4 _e88 = Hu[o + 1u];
                metal::float4 _e93 = Hu[q + 1u];
                metal::float4 _e99 = Hu[o + 2u];
                metal::float4 _e104 = Hu[q + 2u];
                m = _e74 + (w[_e75] * metal::float3x4(metal::mix(_e79, _e82, k_3), metal::mix(_e88, _e93, k_3), metal::mix(_e99, _e104, k_3)));
            }
        }
    }
    metal::float3x4 _e112 = m;
    return _e112;
}

metal::float3 sitio(
    uint k_2
) {
    if (k_2 == 0u) {
        return metal::float3(0.0);
    }
    float a_1 = static_cast<float>(k_2) * 2.39996;
    float r = 26.0 * metal::sqrt(static_cast<float>(k_2));
    return metal::float3(metal::cos(a_1) * r, metal::sin(static_cast<float>(k_2) * 1.7) * 6.0, metal::sin(a_1) * r);
}

metal::float3 entorno(
    metal::float3 d,
    float lod,
    metal::texture2d<float, metal::access::sample> tEnv,
    metal::sampler sRep
) {
    metal::float4 _e22 = tEnv.sample(sRep, metal::float2((metal::atan2(d.z, d.x) / 6.2831855) + 0.5, metal::clamp(metal::acos(metal::clamp(d.y, -1.0, 1.0)) / 3.1415927, 0.002, 0.998)), metal::level(lod));
    return _e22.xyz;
}

metal::float3 difusa(
    metal::float3 n,
    constant Marco& M
) {
    metal::float4 _e4 = M.sh.inner[0];
    metal::float4 _e11 = M.sh.inner[1];
    metal::float4 _e18 = M.sh.inner[2];
    metal::float4 _e26 = M.sh.inner[3];
    metal::float4 _e37 = M.sh.inner[4];
    metal::float4 _e46 = M.sh.inner[5];
    metal::float4 _e56 = M.sh.inner[7];
    metal::float4 _e69 = M.sh.inner[6];
    metal::float4 _e85 = M.sh.inner[8];
    return metal::max(((((_e4.xyz * 0.282095) + ((((_e11.xyz * n.y) + (_e18.xyz * n.z)) + (_e26.xyz * n.x)) * 0.488603)) + (((((_e37.xyz * n.x) * n.y) + ((_e46.xyz * n.y) * n.z)) + ((_e56.xyz * n.x) * n.z)) * 1.092548)) + ((_e69.xyz * 0.315392) * (((3.0 * n.z) * n.z) - 1.0))) + ((_e85.xyz * 0.546274) * ((n.x * n.x) - (n.y * n.y))), metal::float3(0.0));
}

float sombra(
    metal::float3 p,
    float ang,
    constant Marco& M,
    metal::depth2d<float, metal::access::sample> tSom,
    metal::sampler sCmp
) {
    float s = 0.0;
    bool local = {};
    uint i_4 = 0u;
    metal::float4x4 _e4 = M.svp;
    metal::float4 q_1 = _e4 * metal::float4(p, 1.0);
    metal::float2 uv = (q_1.xy * metal::float2(0.5, -0.5)) + metal::float2(0.5);
    if (!(metal::any(uv < metal::float2(0.0)))) {
        local = metal::any(uv > metal::float2(1.0));
    } else {
        local = true;
    }
    bool _e30 = local;
    if (_e30) {
        return 1.0;
    }
    uint2 loop_bound_1 = uint2(4294967295u);
    bool loop_init_1 = true;
    while(true) {
        if (metal::all(loop_bound_1 == uint2(0u))) { break; }
        loop_bound_1 -= uint2(loop_bound_1.y == 0u, 1u);
        if (!loop_init_1) {
            uint _e65 = i_4;
            i_4 = _e65 + 1u;
        }
        loop_init_1 = false;
        uint _e34 = i_4;
        if (_e34 < 16u) {
        } else {
            break;
        }
        {
            uint _e37 = i_4;
            float a_2 = (static_cast<float>(_e37) * 2.39996) + ang;
            uint _e42 = i_4;
            float r_1 = (metal::sqrt((static_cast<float>(_e42) + 0.5) / 16.0) * 2.6) / 4096.0;
            float _e53 = s;
            float _e62 = tSom.sample_compare(sCmp, uv + (metal::float2(metal::cos(a_2), metal::sin(a_2)) * r_1), q_1.z);
            s = _e53 + _e62;
        }
    }
    float _e67 = s;
    return _e67 / 16.0;
}

float grano(
    metal::float2 p_1
) {
    return metal::fract(52.982918 * metal::fract(metal::dot(p_1, metal::float2(0.06711056, 0.00583715))));
}

float brillo(
    metal::float3 N,
    metal::float3 V0_,
    metal::float3 L,
    float rug,
    float F0_
) {
    metal::float3 H = metal::normalize(V0_ + L);
    float a_3 = rug * rug;
    float a2_ = a_3 * a_3;
    float _e10 = sat(metal::dot(N, H));
    float _e12 = sat(metal::dot(N, L));
    float _e14 = sat(metal::dot(N, V0_));
    float nv = _e14 + 0.0001;
    float d_1 = ((_e10 * _e10) * (a2_ - 1.0)) + 1.0;
    float g = 0.5 / metal::max((_e12 * metal::sqrt(((nv * nv) * (1.0 - a2_)) + a2_)) + (nv * metal::sqrt(((_e12 * _e12) * (1.0 - a2_)) + a2_)), 0.0001);
    float _e51 = sat(metal::dot(V0_, H));
    return (((a2_ / ((3.1415927 * d_1) * d_1)) * g) * _e12) * (F0_ + ((1.0 - F0_) * metal::pow(1.0 - _e51, 5.0)));
}

metal::float4 piel(
    V v_5,
    bool cara_2,
    bool ala,
    constant Marco& M,
    metal::texture2d<float, metal::access::sample> tEnv,
    metal::depth2d<float, metal::access::sample> tSom,
    metal::sampler sRep,
    metal::sampler sCmp,
    metal::texture2d<float, metal::access::sample> dC,
    metal::texture2d<float, metal::access::sample> dN,
    metal::texture2d<float, metal::access::sample> dO
) {
    metal::float3 Ng = {};
    bool local_1 = {};
    metal::float3 x_1 = {};
    Ng = metal::normalize(v_5.n);
    if (ala) {
        local_1 = !(cara_2);
    } else {
        local_1 = false;
    }
    bool _e10 = local_1;
    if (_e10) {
        metal::float3 _e11 = Ng;
        Ng = -(_e11);
    }
    metal::float4 _e15 = M.cam;
    metal::float3 V0_1 = metal::normalize(_e15.xyz - v_5.p);
    metal::float4 _e22 = M.sol;
    metal::float3 L_1 = _e22.xyz;
    metal::float3 _e26 = Ng;
    metal::float3 _e27 = Ng;
    metal::float3 T = metal::normalize(v_5.t.xyz - (_e26 * metal::dot(_e27, v_5.t.xyz)));
    metal::float3 _e34 = Ng;
    metal::float3 B = metal::cross(_e34, T) * v_5.t.w;
    metal::float4 c4_ = dC.sample(sRep, v_5.uv);
    metal::float4 _e46 = dN.sample(sRep, v_5.uv);
    metal::float3 nn = (_e46.xyz * 2.0) - metal::float3(1.0);
    metal::float4 _e56 = dO.sample(sRep, v_5.uv);
    metal::float3 o_1 = _e56.xyz;
    metal::float3 _e63 = Ng;
    metal::float3 N_1 = metal::normalize(((T * nn.x) + (B * nn.y)) + (_e63 * metal::max(nn.z, 0.2)));
    metal::float3 c = c4_.xyz;
    metal::float3 gN = metal::fwidth(N_1);
    float rug_1 = metal::clamp(metal::sqrt((o_1.y * o_1.y) + metal::min(metal::dot(gN, gN) * 0.25, 0.18)), 0.14, 1.0);
    metal::float3 _e86 = Ng;
    float _e92 = grano(v_5.s.xy);
    float _e95 = sombra(v_5.p + (_e86 * 0.05), _e92 * 6.283, M, tSom, sCmp);
    float nl = metal::dot(N_1, L_1);
    float _e98 = Ng.y;
    float _e103 = sat((_e98 * 0.5) + 0.6);
    float hor = metal::mix(0.45, 1.0, _e103);
    float ao = o_1.x * hor;
    metal::float4 _e114 = M.esol;
    float _e117 = sat(nl);
    metal::float3 _e120 = difusa(N_1, M);
    x_1 = ((((c / metal::float3(3.1415927)) * _e114.xyz) * _e117) * _e95) + ((c * _e120) * ao);
    metal::float3 _e125 = x_1;
    float _e127 = brillo(N_1, V0_1, L_1, rug_1, 0.045);
    metal::float4 _e130 = M.esol;
    x_1 = _e125 + ((_e127 * _e130.xyz) * _e95);
    float _e136 = sat(metal::dot(N_1, V0_1));
    metal::float4 r4_ = (rug_1 * metal::float4(-1.0, -0.0275, -0.572, 0.022)) + metal::float4(1.0, 0.0425, 1.04, -0.04);
    float a4_ = (metal::min(r4_.x * r4_.x, metal::exp2(-9.28 * _e136)) * r4_.x) + r4_.y;
    metal::float2 ab = (metal::float2(-1.04, 1.04) * a4_) + r4_.zw;
    metal::float3 _e166 = x_1;
    metal::float3 _e172 = entorno(metal::reflect(-(V0_1), N_1), metal::sqrt(rug_1) * 7.0, tEnv, sRep);
    x_1 = _e166 + ((_e172 * ((0.045 * ab.x) + ab.y)) * ao);
    if (ala) {
        metal::float3 tr = (((c / metal::float3(metal::max(metal::max(c.x, metal::max(c.y, c.z)), 0.02))) * metal::float3(1.0, 0.5, 0.26)) * c4_.w) * 0.4;
        float _e205 = grano(v_5.s.xy);
        float _e208 = sombra(v_5.p + (L_1 * 0.5), _e205 * 6.283, M, tSom, sCmp);
        metal::float3 _e209 = x_1;
        metal::float4 _e215 = M.esol;
        metal::float3 _e218 = Ng;
        float _e225 = sat((-(metal::dot(_e218, L_1)) * 1.1) + 0.05);
        metal::float3 _e229 = difusa(-(N_1), M);
        x_1 = _e209 + (((((tr / metal::float3(3.1415927)) * _e215.xyz) * _e225) * _e208) + ((tr * _e229) * 0.5));
    }
    metal::float3 _e235 = x_1;
    return metal::float4(_e235, 1.0);
}

metal::float3 aces(
    metal::float3 x_2
) {
    return metal::clamp((x_2 * ((2.51 * x_2) + metal::float3(0.03))) / ((x_2 * ((2.43 * x_2) + metal::float3(0.59))) + metal::float3(0.14)), metal::float3(0.0), metal::float3(1.0));
}

struct vsInput {
};
struct vsOutput {
    metal::float4 s [[position]];
    metal::float3 p [[user(loc0), center_perspective]];
    metal::float3 n [[user(loc1), center_perspective]];
    metal::float4 t [[user(loc2), center_perspective]];
    metal::float2 uv [[user(loc3), center_perspective]];
};
vertex vsOutput vs(
  uint i [[vertex_id]]
, uint k [[instance_id]]
, constant Marco& M [[buffer(0)]]
, device type_6 const& Vs [[buffer(1)]]
, device type_7 const& Hu [[buffer(2)]]
, constant _mslBufferSizes& _buffer_sizes [[buffer(3)]]
) {
    V v = {};
    Ve e_1 = Vs[i];
    metal::float3x4 _e5 = matriz(e_1, M, Hu, _buffer_sizes);
    metal::float3 _e12 = sitio(k);
    v.p = (metal::float4(e_1.p, 1.0) * _e5) + _e12;
    v.n = metal::float4(e_1.n, 0.0) * _e5;
    v.t = metal::float4(metal::float4(e_1.t.xyz, 0.0) * _e5, e_1.t.w);
    v.uv = metal::float2(e_1.u, e_1.v);
    metal::float4x4 _e35 = M.vp;
    metal::float3 _e37 = v.p;
    v.s = _e35 * metal::float4(_e37, 1.0);
    V _e41 = v;
    const auto _tmp = _e41;
    return vsOutput { _tmp.s, _tmp.p, _tmp.n, _tmp.t, _tmp.uv };
}


struct vsSombraInput {
};
struct vsSombraOutput {
    metal::float4 member_1 [[position]];
};
vertex vsSombraOutput vsSombra(
  uint i_1 [[vertex_id]]
, uint k_1 [[instance_id]]
, constant Marco& M [[buffer(0)]]
, device type_6 const& Vs [[buffer(1)]]
, device type_7 const& Hu [[buffer(2)]]
, constant _mslBufferSizes& _buffer_sizes [[buffer(3)]]
) {
    Ve e_2 = Vs[i_1];
    metal::float4x4 _e7 = M.svp;
    metal::float3x4 _e11 = matriz(e_2, M, Hu, _buffer_sizes);
    metal::float3 _e13 = sitio(k_1);
    return vsSombraOutput { _e7 * metal::float4((metal::float4(e_2.p, 1.0) * _e11) + _e13, 1.0) };
}


struct fsCuerpoInput {
    metal::float3 p_2 [[user(loc0), center_perspective]];
    metal::float3 n_1 [[user(loc1), center_perspective]];
    metal::float4 t [[user(loc2), center_perspective]];
    metal::float2 uv [[user(loc3), center_perspective]];
};
struct fsCuerpoOutput {
    metal::float4 member_2 [[color(0)]];
};
fragment fsCuerpoOutput fsCuerpo(
  fsCuerpoInput varyings_2 [[stage_in]]
, metal::float4 s_1 [[position]]
, bool cara [[front_facing]]
, constant Marco& M [[buffer(0)]]
, metal::texture2d<float, metal::access::sample> tEnv [[texture(0)]]
, metal::depth2d<float, metal::access::sample> tSom [[texture(1)]]
, metal::sampler sRep [[sampler(0)]]
, metal::sampler sCmp [[sampler(1)]]
, metal::texture2d<float, metal::access::sample> dC [[texture(2)]]
, metal::texture2d<float, metal::access::sample> dN [[texture(3)]]
, metal::texture2d<float, metal::access::sample> dO [[texture(4)]]
) {
    const V v_1 = { s_1, varyings_2.p_2, varyings_2.n_1, varyings_2.t, varyings_2.uv };
    metal::float4 _e3 = piel(v_1, cara, false, M, tEnv, tSom, sRep, sCmp, dC, dN, dO);
    return fsCuerpoOutput { _e3 };
}


struct fsAlaInput {
    metal::float3 p_2 [[user(loc0), center_perspective]];
    metal::float3 n_1 [[user(loc1), center_perspective]];
    metal::float4 t [[user(loc2), center_perspective]];
    metal::float2 uv [[user(loc3), center_perspective]];
};
struct fsAlaOutput {
    metal::float4 member_3 [[color(0)]];
};
fragment fsAlaOutput fsAla(
  fsAlaInput varyings_3 [[stage_in]]
, metal::float4 s_2 [[position]]
, bool cara_1 [[front_facing]]
, constant Marco& M [[buffer(0)]]
, metal::texture2d<float, metal::access::sample> tEnv [[texture(0)]]
, metal::depth2d<float, metal::access::sample> tSom [[texture(1)]]
, metal::sampler sRep [[sampler(0)]]
, metal::sampler sCmp [[sampler(1)]]
, metal::texture2d<float, metal::access::sample> dC [[texture(2)]]
, metal::texture2d<float, metal::access::sample> dN [[texture(3)]]
, metal::texture2d<float, metal::access::sample> dO [[texture(4)]]
) {
    const V v_2 = { s_2, varyings_3.p_2, varyings_3.n_1, varyings_3.t, varyings_3.uv };
    metal::float4 _e3 = piel(v_2, cara_1, true, M, tEnv, tSom, sRep, sCmp, dC, dN, dO);
    return fsAlaOutput { _e3 };
}


struct vsPantallaInput {
};
struct vsPantallaOutput {
    metal::float4 s [[position]];
    metal::float2 q [[user(loc0), center_perspective]];
};
vertex vsPantallaOutput vsPantalla(
  uint i_2 [[vertex_id]]
) {
    metal::float2 q_2 = (metal::float2(static_cast<float>((i_2 << 1u) & 2u), static_cast<float>(i_2 & 2u)) * 2.0) - metal::float2(1.0);
    const auto _tmp_1 = P {metal::float4(q_2, 1.0, 1.0), q_2};
    return vsPantallaOutput { _tmp_1.s, _tmp_1.q };
}


struct fsFondoInput {
    metal::float2 q [[user(loc0), center_perspective]];
};
struct fsFondoOutput {
    metal::float4 member_5 [[color(0)]];
};
fragment fsFondoOutput fsFondo(
  fsFondoInput varyings_5 [[stage_in]]
, metal::float4 s_3 [[position]]
, constant Marco& M [[buffer(0)]]
, metal::texture2d<float, metal::access::sample> tEnv [[texture(0)]]
, metal::sampler sRep [[sampler(0)]]
) {
    const P v_3 = { s_3, varyings_5.q };
    metal::float4 _e3 = M.f;
    metal::float4 _e7 = M.r;
    float _e15 = M.r.w;
    metal::float4 _e20 = M.u;
    float _e28 = M.u.w;
    metal::float3 d_2 = metal::normalize((_e3.xyz + ((_e7.xyz * v_3.q.x) * _e15)) + ((_e20.xyz * v_3.q.y) * _e28));
    metal::float3 _e33 = entorno(d_2, 0.6, tEnv, sRep);
    return fsFondoOutput { metal::float4(_e33, 1.0) };
}

metal::int2 naga_f2i32(metal::float2 value) {
    return static_cast<metal::int2>(metal::clamp(value, -2147483600.0, 2147483500.0));
}


struct fsFinalInput {
    metal::float2 q [[user(loc0), center_perspective]];
};
struct fsFinalOutput {
    metal::float4 member_6 [[color(0)]];
};
fragment fsFinalOutput fsFinal(
  fsFinalInput varyings_6 [[stage_in]]
, metal::float4 s_4 [[position]]
, metal::texture2d<float, metal::access::sample> tHdr [[texture(0)]]
) {
    const P v_4 = { s_4, varyings_6.q };
    metal::float4 _e6 = tHdr.read(metal::uint2(naga_f2i32(v_4.s.xy)), 0);
    metal::float3 c_1 = _e6.xyz;
    float vi = 1.0 - (metal::dot(v_4.q, v_4.q) * 0.11);
    metal::float3 _e18 = aces((c_1 * 0.85) * vi);
    float _e24 = grano(v_4.s.xy);
    return fsFinalOutput { metal::float4(metal::pow(_e18, metal::float3(0.45454547)) + metal::float3((_e24 - 0.5) / 255.0), 1.0) };
}
