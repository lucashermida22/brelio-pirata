import * as T from 'three/webgpu';

/** Abre una foto como textura. En un hilo aparte no hay <img>, que es lo que usa TextureLoader. */
export const abreFoto = typeof document === 'undefined' ? async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Falta ${u}`); const t = new T.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.needsUpdate = true; return t; } : (u) => new T.TextureLoader().loadAsync(u);
