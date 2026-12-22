/** Static world data stays on the host; private fields must never be sent to players. */
export interface SourceRef { fileName: string; page: number; excerpt: string }
export interface WorldEntity { id: string; name: string; source?: SourceRef; needsReview?: boolean }
export interface Scene extends WorldEntity { description: string; exits: string[]; objectIds: string[] }
export interface NPC extends WorldEntity { publicDescription: string; personality: string[]; knowledge: string[]; secrets: string[] }
export interface Clue extends WorldEntity { description: string; initiallyVisible: boolean }
export interface StoryEvent extends WorldEntity { trigger: string; condition: Record<string, string>; effects: GameEffect[] }
export interface World { id: string; name: string; description: string; ruleset: string; scenes: Scene[]; npcs: NPC[]; clues: Clue[]; events: StoryEvent[] }
export interface Character { id: string; name: string; attributes: Record<string, number>; skills: Record<string, number>; hp: number; san: number }
export interface PlayerState { id: string; name: string; character: Character | null; ready: boolean }
export interface GameState { worldId: string; version: number; currentSceneId: string; currentTurn: number; players: PlayerState[]; unlockedClueIds: string[]; flags: Record<string, boolean>; inventory: Record<string, string[]> }
export interface GameEffect { type: string; parameters: Record<string, unknown> }
export interface GameAction { id: string; playerId: string; text: string; expectedVersion: number }
export interface ValidationResult { valid: boolean; reason?: string }
export interface CheckResult { roll: number; target: number; success: boolean }
/** Every command carries a unique request ID and the caller's last known version. Identity is verified by the server, never trusted from this envelope. */
export interface MessageEnvelope<T> { roomId: string; requestId: string; playerId: string; stateVersion: number; payload: T }
export interface ClientEvents {
  'room:join': (message: MessageEnvelope<{ roomCode: string }>) => void;
  'player:ready': (message: MessageEnvelope<{ ready: boolean }>) => void;
  'player:action': (message: MessageEnvelope<{ text: string }>) => void;
}
export interface ServerEvents {
  'game:state_sync': (message: MessageEnvelope<GameState>) => void;
  'system:error': (message: MessageEnvelope<{ code: string; message: string }>) => void;
}
