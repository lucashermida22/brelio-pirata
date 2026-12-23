// Lo que se usa de postprocessing. Nombrarlo aquí deja que el build tire el resto: si una animación necesita otro efecto
// (T.PP.LoQueSea), se añade a esta lista.
export {
  BloomEffect, ChromaticAberrationEffect, DepthOfFieldEffect, Effect, EffectAttribute, EffectComposer, EffectPass, GodRaysEffect,
  NoiseEffect, RenderPass, ShockWaveEffect, SMAAEffect, SMAAPreset, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';
