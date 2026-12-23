// Lectura de lo ya pintado, para agua, gotas y partículas
export const PINTADO = /* wgsl */`
@group(1) @binding(0) var tCol: texture_2d<f32>; @group(1) @binding(1) var tPro: texture_depth_2d;
fn lejos(d: f32) -> f32 { let n = M.cam.w; let f = M.f.w; return f * n / (d * (f - n) + n); }
fn zEscena(s: vec2f) -> f32 { return lejos(textureLoad(tPro, vec2i(s), 0)); }
fn rayo(s: vec2f) -> vec3f { let q = (s - M.jit.xy) * M.tam.zw * vec2f(2., -2.) + vec2f(-1., 1.); return M.f.xyz + M.r.xyz * q.x * M.r.w + M.u.xyz * q.y * M.u.w; }   // por metro de fondo
`;
