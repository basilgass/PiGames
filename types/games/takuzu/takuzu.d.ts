import type { TakuzuCell, TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle, TakuzuSpec } from "./takuzu.types";
import { GameFacade } from "../../core/pigame.facade";
import type { SolverResult } from "../../core/types/solver.types";
export declare class Takuzu extends GameFacade<TakuzuSpec> {
    protected _minSize: number;
    protected _maxSize: number;
    validateUserValues(): TakuzuCell[];
    protected _createCell(row: number, col: number): TakuzuCell;
    protected _validateSize(size: number): number;
    protected _validatePuzzleValue(value: number): boolean;
    protected _validateExtraConfig(config: Partial<TakuzuConfig>): Partial<TakuzuConfig>;
    protected _parseText(text: string): TakuzuPuzzle;
    protected _solveGame(puzzle: TakuzuPuzzle, config: Partial<TakuzuConfig>): SolverResult<TakuzuDeductionTechnique>;
    protected _generatePuzzle(config: TakuzuConfig): TakuzuPuzzle;
}
//# sourceMappingURL=takuzu.d.ts.map