import { describe, expect, it } from 'vitest';
import { renderTemplateNarration } from '../packages/ai-kp/src/index';

describe('template narration', () => {
  it('reports the authoritative check without rolling or changing the result', () => {
    expect(renderTemplateNarration({ kind: 'check', characterName: '林', skillName: '侦查', roll: 73, target: 50, success: false }))
      .toBe('林进行侦查检定：掷出 73，目标 50。检定失败。');
  });
  it('does not invent an NPC answer when no public reply is available', () => {
    expect(renderTemplateNarration({ kind: 'npc', npcName: '管家' })).toBe('管家沉默片刻，似乎没有更多可以说的。');
  });
  it('uses only the supplied visible scene and asks for clarification on uncertain actions', () => {
    expect(renderTemplateNarration({ kind: 'scene', sceneName: '门厅', description: '烛火摇曳。' })).toBe('【门厅】烛火摇曳。');
    expect(renderTemplateNarration({ kind: 'clarification' })).toContain('补充目标');
  });
});
