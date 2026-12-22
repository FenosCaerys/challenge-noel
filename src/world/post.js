import { HalfFloatType } from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, NoiseEffect, ToneMappingEffect, ToneMappingMode, BlendFunction } from 'postprocessing';

// Finition cinéma, réservée aux machines qui la supportent.
export function createPost(renderer, scene, camera) {
  const c = new EffectComposer(renderer, { frameBufferType: HalfFloatType, multisampling: 4 });
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.62, luminanceSmoothing: 0.35, intensity: 0.72, radius: 0.72 });
  const grain = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: false }); grain.blendMode.opacity.value = 0.085;
  c.addPass(new RenderPass(scene, camera));
  c.addPass(new EffectPass(camera, bloom, new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ offset: 0.28, darkness: 0.55 }), grain));
  return c;
}
