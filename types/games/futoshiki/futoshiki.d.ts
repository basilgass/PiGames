import type { FutoshikiCell, FutoshikiConfig, FutoshikiDeductionTechnique, FutoshikiInequalityType, FutoshikiPuzzle, FutoshikiSpec } from "./futoshiki.types";
import { GameFacade } from "../../core/pigame.facade";
import type { CellDirection } from "../../core/types/game.types";
import type { SolverResult } from "../../core/types/solver.types";
export declare class Futoshiki extends GameFacade<FutoshikiSpec> {
    #private;
    protected _minSize: number;
    protected _maxSize: number;
    getSign(row: number, col: number, direction: CellDirection): FutoshikiInequalityType;
    setSign(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" | "bottom"): this;
    validateUserValues(): FutoshikiCell[];
    protected _createCell(row: number, col: number): FutoshikiCell;
    protected _validatePuzzleValue(value: number, size: number): boolean;
    protected _validateExtraPuzzle(puzzle: FutoshikiPuzzle): void;
    protected _extraPuzzle(): {
        inequalities: {
            right: FutoshikiInequalityType[][];
            bottom: FutoshikiInequalityType[][];
        };
    };
    protected _loadExtraPuzzle(puzzle: FutoshikiSpec["puzzle"]): void;
    protected _validateExtraConfig(config: Partial<FutoshikiConfig>): Partial<FutoshikiConfig>;
    protected _parseText(text: string): FutoshikiPuzzle;
    protected _toShare(): string;
    protected _solveGame(puzzle: FutoshikiPuzzle, config: Partial<FutoshikiConfig>): SolverResult<FutoshikiDeductionTechnique>;
    protected _generatePuzzle(config: FutoshikiConfig): FutoshikiPuzzle;
}
//# sourceMappingURL=futoshiki.d.ts.map