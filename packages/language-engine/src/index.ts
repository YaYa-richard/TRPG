export type ActionIntent = 'MOVE' | 'INVESTIGATE' | 'OBSERVE' | 'TALK' | 'QUESTION' | 'PERSUADE' | 'DECEIVE' | 'INTIMIDATE' | 'STEALTH' | 'STEAL' | 'ATTACK' | 'DEFEND' | 'USE_ITEM' | 'SKILL_CHECK' | 'SPECIAL_ACTION' | 'UNKNOWN';
export interface ParsedAction { intent: ActionIntent; targetId?: string; method?: string; confidence: number }
export interface LanguageEngine { parse(text: string, visibleEntityIds: string[]): Promise<ParsedAction> }
