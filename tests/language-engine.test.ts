import { describe, expect, it } from 'vitest';
import { RuleBasedLanguageEngine, type VisibleEntity } from '../packages/language-engine/src/index';
const engine = new RuleBasedLanguageEngine();
const visible: VisibleEntity[] = [
  { id: 'chest', name: '木箱', aliases: ['箱子'] },
  { id: 'butler', name: '管家' },
  { id: 'hall', name: '大厅' },
];
describe('CPU-only language parser', () => {
  it.each(['我打算检查一下这个箱子', '看看箱子', '请调查木箱', '看箱子'])('maps synonyms and visible aliases to the same target: %s', async input => {
    expect(await engine.parse(input, visible)).toMatchObject({ status: 'recognized', intent: 'INVESTIGATE', targetId: 'chest' });
  });
  it.each([['前往大厅', 'MOVE', 'hall'], ['去大厅', 'MOVE', 'hall'], ['问管家', 'QUESTION', 'butler'], ['询问管家', 'QUESTION', 'butler'], ['攻击管家', 'ATTACK', 'butler']])('recognizes a basic action: %s', async (input, intent, targetId) => {
    expect(await engine.parse(input, visible)).toMatchObject({ status: 'recognized', intent, targetId });
  });
  it('asks when the name is shared or the target is not visible', async () => {
    expect(await engine.parse('看看箱子', [...visible, { id: 'other', name: '铁箱', aliases: ['箱子'] }])).toMatchObject({ status: 'clarification', intent: 'UNKNOWN' });
    expect(await engine.parse('看看宝箱', visible)).toMatchObject({ status: 'clarification', intent: 'UNKNOWN' });
  });
  it.each(['我看到箱子', '不要检查箱子', '我不检查箱子', '我不攻击管家', '检查箱子打开箱子', '如果检查箱子会怎样', '检查箱子然后攻击管家', '假装调查箱子', '我刚才检查箱子', '你能检查箱子吗？', '“检查箱子”', '我不知道'])('does not execute uncertain or compound expressions: %s', async input => {
    expect(await engine.parse(input, visible)).toMatchObject({ status: 'clarification', intent: 'UNKNOWN' });
  });
  it('treats entity names containing action words as names, not extra actions', async () => {
    expect(await engine.parse('询问观察者', [{ id: 'watcher', name: '观察者' }])).toMatchObject({ intent: 'QUESTION', targetId: 'watcher', status: 'recognized' });
  });
  it('does not create a target for a targetless action', async () => {
    expect(await engine.parse('环顾四周', visible)).toMatchObject({ status: 'recognized', intent: 'OBSERVE' });
  });
});
