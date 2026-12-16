import type { CellTypeBase } from "../../core/types/game.types";
export interface TakuzuCell extends CellTypeBase<TakuzuContradiction> {
}
export interface TakuzuContradiction {
    value: boolean;
}
export interface TakuzuConfig {
    bigHoles: boolean;
    maxGuesses: number;
    minDifficulty?: number;
    maxAttempts?: number;
    trackDeductions: boolean;
}
export interface TakuzuPuzzle {
    size: number;
    givens: (number | null)[][];
}
export type TakuzuDeductionTechnique = 'single' | 'hole' | 'remaining';
export interface TakuzuSnapshot {
    id: string;
    puzzle: TakuzuPuzzle;
    userValues: (number | null)[][];
    userCandidates: number[][];
}
export interface TakuzuSpec {
    config: TakuzuConfig;
    contradiction: TakuzuContradiction;
    cell: TakuzuCell;
    puzzle: TakuzuPuzzle;
    snapshot: TakuzuSnapshot;
    technique: TakuzuDeductionTechnique;
}
//# sourceMappingURL=takuzu.types.d.ts.map