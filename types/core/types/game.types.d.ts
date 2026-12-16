export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export interface RowCol {
    row: number;
    col: number;
}
export interface RowColValue {
    row: number;
    col: number;
    value: number;
}
export type CellDirection = "top" | "bottom" | "left" | "right";
export interface CellTypeBase<ContradictionType extends ContradictionBase> {
    row: number;
    col: number;
    given: number | null;
    userValue: number | null;
    userCandidates: number;
    contradiction: ContradictionType;
}
export interface SolverConfig {
    maxGuesses: number;
    trackDeductions: boolean;
}
export interface GameConfigBase extends SolverConfig {
    minDifficulty?: number;
    maxAttempts?: number;
}
export interface GamePuzzleBase {
    size: number;
    givens: (number | null)[][];
}
export interface GameSnapshotBase {
    id: string;
    puzzle: GamePuzzleBase;
    userValues: (number | null)[][];
    userCandidates: number[][];
}
export type ContradictionBase = object;
export interface GameSpec {
    config: GameConfigBase;
    contradiction: ContradictionBase;
    cell: CellTypeBase<ContradictionBase>;
    puzzle: GamePuzzleBase;
    snapshot: GameSnapshotBase;
    technique: string;
}
//# sourceMappingURL=game.types.d.ts.map