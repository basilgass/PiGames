import type { RowColValue } from "./game.types";
export interface SolverDeduction<T> {
    row: number;
    col: number;
    value: number;
    technique: T;
}
export interface SolverResult<DeductionsNamesType> {
    solution: number[][] | null;
    unique: boolean;
    ambiguousCells: RowColValue[];
    unresolved: boolean;
    deductions: SolverDeduction<DeductionsNamesType>[];
    guesses: number;
    difficultyRating: number | null;
}
export interface GridSolveState {
    result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved';
    cause: RowColValue[];
}
export type HintKind<T> = 'wrong' | T;
export interface HintType<T> {
    row: number;
    col: number;
    value: number;
    kind: HintKind<T>;
}
export interface SolveStep<Technique> {
    technique: Technique;
    run: () => boolean;
}
export interface SolveLevel<Technique, Config> {
    enabledBy?: keyof Config;
    steps: SolveStep<Technique>[];
}
//# sourceMappingURL=solver.types.d.ts.map