import type {TectonicConfig, TectonicDeductionTechnique, TectonicPuzzle} from "./tectonic.types"
import type {SolveLevel, SolverResult} from "../../core/types/solver.types"
import {GridSearch} from "../../core/game.search"
import type {RowCol} from "../../core/types/game.types"


export function solveTectonic(puzzle: TectonicPuzzle, config?: Partial<TectonicConfig>): SolverResult<TectonicDeductionTechnique> {
	return new TectonicSearch(puzzle, config).run()
}

class TectonicSearch extends GridSearch<TectonicDeductionTechnique, TectonicConfig> {
	#regions: number[][] = []
	
    protected override _fullMask(): number {
        throw new Error("Method not implemented.")
    }
    protected override _initialize(grid: number[][]): void {
        throw new Error("Method not implemented.")
    }
    protected override _levels(): SolveLevel<TectonicDeductionTechnique, TectonicConfig>[] {
        throw new Error("Method not implemented.")
    }
    protected override _isResolved(): boolean {
        throw new Error("Method not implemented.")
    }
    protected override _chooseGuessCell(): RowCol | null {
        throw new Error("Method not implemented.")
    }
    protected override _restoreGrid(grid: number[][], row: number, col: number, value: number): void {
        throw new Error("Method not implemented.")
    }
    protected override _rating(): number {
        throw new Error("Method not implemented.")
    }
	constructor(puzzle: TectonicPuzzle, config?: Partial<TectonicConfig>) {
		super({rows: puzzle.rows, cols: puzzle.cols}, puzzle.givens, Object.assign(
			{}, {
				maxRegionSize: 5,
				allowSingletons: true,
				maxGuesses: Infinity,
				trackDeductions: false
			}, config))

	}
}