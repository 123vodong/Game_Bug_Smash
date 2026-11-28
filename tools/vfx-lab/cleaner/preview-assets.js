import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadChampionModels } from '../../../src/three/units/champions.js';
import { loadSkillModels, loadSkillTextures } from '../../../src/three/assets/skill-assets.js';

export async function loadPreviewAssets() {
  const [models, presentation, effects, sparring] = await Promise.all([
    loadChampionModels(), loadSkillModels(), loadSkillTextures(),
    new GLTFLoader().loadAsync(new URL('./assets/sparring.glb', import.meta.url).href)
  ]);
  return { ...models, lab: { ...presentation, effects, sparring } };
}
