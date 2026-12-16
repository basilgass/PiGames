import type { RowCol, RowColValue, SolverConfig } from "./types/game.types";
import type { SolveLevel, SolverDeduction, SolverResult } from "./types/solver.types";
export declare abstract class GridSearch<Technique extends string, Config extends SolverConfig> {
    #private;
    protected _size: number;
    protected _config: Config;
    protected _givens: (number | null)[][];
    protected _candidates: number[][];
    protected _gridStack: {
        row: number;
        col: number;
        grid: number[][];
    }[];
    protected _deductions: SolverDeduction<Technique>[];
    protected _guesses: number;
    protected _technique: Technique;
    protected _techniqueCounts: Map<Technique, number>;
    constructor(size: number, givens: (number | null)[][], config: Config);
    run(): SolverResult<Technique>;
    protected abstract _fullMask(): number;
    protected abstract _initialize(grid: number[][]): void;
    protected abstract _levels(): SolveLevel<Technique, Config>[];
    protected abstract _isResolved(): boolean;
    protected abstract _chooseGuessCell(): RowCol | null;
    protected abstract _restoreGrid(grid: number[][], row: number, col: number, value: number): void;
    protected abstract _rating(): number;
    protected _ambiguousCells(): RowColValue[];
    protected _guessGrid(): void;
    protected _popGrid(): void;
    protected _solution(): number[][];
}
//# sourceMappingURL=pigame.search.d.ts.map