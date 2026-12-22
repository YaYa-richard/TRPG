import type { SourceRef, World } from '../../shared-types/src/index';
export interface ImportIssue { message: string; source?: SourceRef }
export interface WorldDraft { world: World; pageCount: number; issues: ImportIssue[] }
/** Import must validate type/size, preserve provenance and await explicit host confirmation. */
export interface WorldBuilder { extractPdf(file: Uint8Array, fileName: string): Promise<WorldDraft>; validate(draft: WorldDraft): ImportIssue[] }
