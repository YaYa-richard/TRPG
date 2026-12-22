import type { Character, CheckResult, GameAction, GameEffect, GameState, ValidationResult } from '../../shared-types/src/index';
/** Implementations own all authoritative state transitions. */
export interface RuleAdapter {
  validateAction(action: GameAction, state: GameState): ValidationResult;
  performCheck(character: Character, skill: string, difficulty?: string): CheckResult;
  applyEffect(state: GameState, effect: GameEffect): GameState;
}
