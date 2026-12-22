/** Only permission-filtered context belongs in a request. Generated text is never a state change. */
export interface NarrativeRequest { actionId: string; stateVersion: number; context: string; maxTokens: number }
export interface NarrativeResponse { actionId: string; stateVersion: number; text: string }
export interface ModelProvider { readonly name: string; generate(request: NarrativeRequest, signal?: AbortSignal): Promise<NarrativeResponse>; dispose(): Promise<void> }
export interface RuntimeConfig { device: 'cpu' | 'cuda' | 'auto'; mode: 'fast' | 'balanced' | 'deep'; contextLength: number; maxTokens: number }
