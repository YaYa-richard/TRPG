/** An original, deliberately small ruleset and scenario for the first single-player loop. */
export interface DemoCharacter { name: string; investigation: number }
export interface DemoState { worldId: 'demo-lantern'; version: number; sceneId: 'entrance' | 'study'; character: DemoCharacter; clues: string[] }
export type DemoAction = { type: 'investigate'; targetId: string } | { type: 'move'; targetId: string } | { type: 'talk'; targetId: string };
export interface DemoResult { state: DemoState; message: string; roll?: number; target?: number; success?: boolean }
export interface VisibleDemoState { version: number; scene: { id: string; name: string; description: string; exits: { id: string; name: string }[]; objects: { id: string; name: string }[]; npcs: { id: string; name: string }[] }; character: DemoCharacter; clues: { id: string; text: string }[] }
export type RollDie = (sides: number) => number;

const scenes = {
  entrance: { name: '旧宅门厅', description: '雨滴敲打着门窗，门厅深处通向一间书房。', exits: ['study'] as const, objects: [] as { id: string; name: string }[], npcs: [{ id: 'caretaker', name: '守夜人' }] },
  study: { name: '书房', description: '烛火照亮书架，桌上放着一只木箱。', exits: ['entrance'] as const, objects: [{ id: 'wooden-box', name: '木箱' }], npcs: [] as { id: string; name: string }[] },
};
const clue = { id: 'note', text: '箱底的便条写着：午夜前，留意门厅的钟声。' };

export function initialDemoState(character: DemoCharacter): DemoState {
  const name = typeof character.name === 'string' ? character.name.trim() : '';
  if (!name || name.length > 40 || !Number.isInteger(character.investigation) || character.investigation < 1 || character.investigation > 99) throw new Error('角色名称或调查技能无效');
  return { worldId: 'demo-lantern', version: 0, sceneId: 'entrance', character: { name, investigation: character.investigation }, clues: [] };
}
export function projectDemoState(state: DemoState): VisibleDemoState {
  const scene = scenes[state.sceneId];
  return { version: state.version, scene: { id: state.sceneId, name: scene.name, description: scene.description, exits: scene.exits.map(id => ({ id, name: scenes[id].name })), objects: scene.objects.map(x => ({ ...x })), npcs: scene.npcs.map(x => ({ ...x })) }, character: { ...state.character }, clues: state.clues.includes(clue.id) ? [{ ...clue }] : [] };
}
/** The caller supplies randomness; no AI or state mutation occurs here. */
export function applyDemoAction(state: DemoState, action: DemoAction, rollDie: RollDie): DemoResult {
  if (!action || typeof action !== 'object' || typeof action.targetId !== 'string') throw new Error('行动无效');
  if (action.type === 'move') {
    if (!(scenes[state.sceneId].exits as readonly string[]).includes(action.targetId)) throw new Error('无法前往该场景');
    const sceneId = action.targetId as DemoState['sceneId'];
    return { state: { ...state, sceneId, version: state.version + 1 }, message: `你走进${scenes[sceneId].name}。` };
  }
  if (action.type === 'talk') {
    if (state.sceneId !== 'entrance' || action.targetId !== 'caretaker') throw new Error('当前场景没有这个人物');
    return { state: { ...state, version: state.version + 1 }, message: '守夜人：书房就在前面，小心脚下的积水。' };
  }
  if (action.type === 'investigate') {
    if (state.sceneId !== 'study' || action.targetId !== 'wooden-box') throw new Error('当前场景没有这个可调查对象');
    const roll = rollDie(100);
    if (!Number.isInteger(roll) || roll < 1 || roll > 100) throw new Error('骰子结果无效');
    const success = roll <= state.character.investigation;
    const clues = success && !state.clues.includes(clue.id) ? [...state.clues, clue.id] : [...state.clues];
    return { state: { ...state, clues, version: state.version + 1 }, message: success ? '调查成功，你发现了箱底的便条。' : '调查未成功，暂时没有新的发现。', roll, target: state.character.investigation, success };
  }
  throw new Error('暂不支持这个行动');
}
