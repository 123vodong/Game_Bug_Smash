import { TextureLoader, SRGBColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const sets = ['General', 'MovementBasic', 'MovementAdvanced', 'CombatMelee', 'CombatRanged', 'Tools'];
const art = ['splash', 'burst', 'shockwave', 'mist'];

const pose = (clip, proc, prop = proc) => ({ clip, proc, prop });
const shoot = pose('Ranged_Magic_Shoot', 'thrust', 'thrust');
const raise = pose('Ranged_Magic_Raise', 'raise', 'raise');
const channel = pose('Ranged_Magic_Spellcasting_Long', 'cast', 'channel');
const dash = pose('Dodge_Forward', 'dash', 'thrust');
const summon = pose('Ranged_Magic_Summon', 'slam', 'slam');
const sweep = pose('Melee_2H_Attack_Slice', 'swing', 'sweep');
const lift = pose('Interact', 'raise', 'raise');

const poses = {
  pixel: [pose('Work_A', 'thrust'), shoot, pose('Dodge_Backward', 'dash'), channel],
  stack: [pose('Throw', 'thrust'), pose('Melee_Block', 'raise'), summon, pose('Hammer', 'slam')],
  ops: [pose('Work_B', 'cast'), raise, dash, channel],
  tester: [pose('Ranged_2H_Shoot', 'thrust'), summon, pose('Dodge_Backward', 'dash'), pose('Ranged_2H_Shooting', 'cast')],
  zero: [summon, dash, pose('Melee_Dualwield_Attack_Slice', 'spin'), pose('Melee_1H_Attack_Stab', 'thrust')],
  model: [shoot, raise, summon, channel],
  guard: [dash, pose('Melee_Block_Attack', 'raise'), pose('Hammer', 'slam'), pose('Melee_2H_Attack_Chop', 'slam')],
  cleaner: [sweep, lift, dash, pose('Melee_2H_Attack_Spinning', 'spin')],
  courier: [dash, pose('PickUp', 'raise'), dash, raise],
  embedded: [pose('Work_C', 'slam'), raise, pose('Use_Item', 'cast'), channel],
  dev: [sweep, pose('Work_B', 'raise'), dash, pose('Melee_2H_Attack_Chop', 'slam')],
  appdev: [pose('Ranged_1H_Shoot', 'thrust'), pose('Ranged_1H_Shooting', 'cast'), pose('Ranged_1H_Reload', 'raise'), channel],
  sprint: [pose('Hammer', 'slam'), lift, pose('Jump_Full_Short', 'dash'), raise],
  cache: [shoot, raise, dash, channel],
  hr: [pose('Throw', 'thrust'), raise, summon, channel],
  lint: [pose('Throw', 'thrust'), pose('Work_A', 'slam'), pose('Use_Item', 'raise'), channel],
  barista: [shoot, raise, pose('Throw', 'swing', 'sweep'), pose('Use_Item', 'cast')],
  oncall: [dash, shoot, lift, channel],
  lex: [sweep, pose('Melee_Block_Attack', 'raise'), dash, pose('Hammer', 'slam')],
  closer: [dash, raise, pose('Dodge_Forward', 'spin'), channel],
  growth: [pose('Throw', 'thrust'), shoot, raise, dash],
  wire: [shoot, raise, summon, channel],
  indie: [dash, shoot, raise, channel],
  mod: [pose('Throw', 'thrust'), pose('Work_A', 'slam'), pose('Hammer', 'slam'), channel],
  ledger: [sweep, raise, pose('Work_B', 'slam'), pose('Hammer', 'slam')],
  roadmap: [shoot, raise, dash, pose('Melee_2H_Attack_Chop', 'slam')],
  recruiter: [pose('Throw', 'thrust'), summon, dash, pose('Melee_1H_Attack_Stab', 'thrust')],
  arch: [summon, shoot, raise, channel],
  cloudy: [shoot, raise, dash, channel],
  router: [shoot, summon, dash, channel],
  em: [shoot, raise, pose('Hammer', 'slam'), channel],
  cabler: [pose('Throw', 'thrust'), shoot, pose('Work_C', 'slam'), dash],
  viral: [shoot, raise, summon, channel],
  clip: [shoot, raise, dash, channel],
  ticket: [shoot, raise, summon, channel],
  aide: [shoot, raise, lift, channel]
};

let sharedClips;
let sharedTextures;

const base = new URL('./skill-presentation/', import.meta.url);
const href = path => new URL(path, base).href;

export function loadSkillModels() {
  sharedClips ??= (async () => {
    const loader = new GLTFLoader();
    const [animationSets, mop] = await Promise.all([
      Promise.all(sets.map(name => loader.loadAsync(href('kaykit/' + name + '.glb')))),
      loader.loadAsync(href('mop.glb'))
    ]);
    const clips = new Map();
    for (const set of animationSets) {
      for (const clip of set.animations) if (clip.name !== 'T-Pose') clips.set(clip.name, clip);
      set.scene.traverse(object => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        for (const material of [object.material].flat()) material.dispose();
      });
    }
    return { clips, poses, mop };
  })().catch(error => { sharedClips = null; throw error; });
  return sharedClips;
}

export function loadSkillTextures() {
  sharedTextures ??= (async () => {
    const loader = new TextureLoader();
    const textures = await Promise.all(art.map(name => loader.loadAsync(href('effect-textures/' + name + '.png'))));
    return new Map(art.map((name, index) => {
      textures[index].colorSpace = SRGBColorSpace;
      return [name, textures[index]];
    }));
  })().catch(error => { sharedTextures = null; throw error; });
  return sharedTextures;
}