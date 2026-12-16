import type { CellTypeBase } from "../../core/types/game.types";
export type FutoshikiInequalityType = '<' | '>' | null;
export interface FutoshikiCell extends CellTypeBase<FutoshikiContradiction> {
    right: FutoshikiInequalityType;
    bottom: FutoshikiInequalityType;
}
export interface FutoshikiContradiction {
    value: boolean;
    right: boolean;
    left: boolean;
    bottom: boolean;
    top: boolean;
}
export interface FutoshikiPuzzle {
    size: number;
    givens: (number | null)[][];
    inequalities: {
        right: FutoshikiInequalityType[][];
        bottom: FutoshikiInequalityType[][];
    };
}
export interface FutoshikiSnapshot {
    id: string;
    puzzle: FutoshikiPuzzle;
    userValues: (number | null)[][];
    userCandidates: number[][];
}
export interface FutoshikiConfig {
    subsets: boolean;
    maxGuesses: number;
    clueWeight: {
        values: number;
        signs: number;
    };
    trackDeductions: boolean;
    minDifficulty?: number;
    maxAttempts?: number;
}
export type FutoshikiDeductionTechnique = 'single' | 'inequality' | 'hidden single' | 'subset';
export interface FutoshikiSpec {
    config: FutoshikiConfig;
    contradiction: FutoshikiContradiction;
    cell: FutoshikiCell;
    puzzle: FutoshikiPuzzle;
    snapshot: FutoshikiSnapshot;
    technique: FutoshikiDeductionTechnique;
}
//# sourceMappingURL=futoshiki.types.d.ts.map