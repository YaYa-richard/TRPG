/** Only permission-filtered context belongs in a request. Generated text is never a state change. */
export interface NarrativeRequest { actionId: string; stateVersion: number; context: string; maxTokens: number }
export interface NarrativeResponse { actionId: string; stateVersion: number; text: string }
export interface ModelProvider { readonly name: string; generate(request: NarrativeRequest, signal?: AbortSignal): Promise<NarrativeResponse>; dispose(): Promise<void> }
export interface RuntimeConfig { device: 'cpu' | 'cuda' | 'auto'; mode: 'fast' | 'balanced' | 'deep'; contextLength: number; maxTokens: number }

/** Only public, already-authorized facts may be passed to a player-facing narrator. */
export type TemplateNarration =
  | { kind: 'scene'; sceneName: string; description: string }
  | { kind: 'check'; characterName: string; skillName: string; roll: number; target: number; success: boolean }
  | { kind: 'npc'; npcName: string; publicReply?: string }
  | { kind: 'clarification' };

/** Deterministic fallback: never reads private world data or makes game decisions. */
export function renderTemplateNarration(input: TemplateNarration): string {
  switch (input.kind) {
    case 'scene': return `【${input.sceneName}】${input.description}`;
    case 'check': return `${input.characterName}进行${input.skillName}检定：掷出 ${input.roll}，目标 ${input.target}。${input.success ? '检定成功。' : '检定失败。'}`;
    case 'npc': return input.publicReply?.trim() ? `${input.npcName}：${input.publicReply.trim()}` : `${input.npcName}沉默片刻，似乎没有更多可以说的。`;
    case 'clarification': return '你打算如何行动？请补充目标和具体做法。';
  }
}
