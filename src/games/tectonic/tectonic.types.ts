import type {
	CellTypeBase,
	GameConfigBase,
	GamePuzzleBase,
	GameSnapshotBase,
	GameSpec
} from "../../core/types/game.types"

export interface TectonicCell extends CellTypeBase<TectonicContradiction> {
	region: number
}

export interface TectonicContradiction {
	/** The same value is in the same row or in the same column. */
	region: boolean,
	neighbour: boolean,
}

export interface TectonicConfig extends GameConfigBase{
	maxRegionSize: number,
	allowSingletons: boolean
}

export interface TectonicPuzzle extends GamePuzzleBase{
	/** The displayed values: 0 or 1, and `null` for a hidden value. */
	regions: number[][]
}

export type TectonicDeductionTechnique = 'single' | 'remaining'

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface TectonicSnapshot extends GameSnapshotBase{
	/** The puzzle: the displayed values. */
	puzzle: TectonicPuzzle,
}


/** The types of the Tectonic game, for `GameFacade`. */
export interface TectonicSpec extends GameSpec{
	/** The options of the solver and of the generator. */
	config: TectonicConfig,
	/** The contradictions of a cell: one flag, true when a rule is broken. */
	contradiction: TectonicContradiction,
	/** A cell of the grid. */
	cell: TectonicCell,
	/** The puzzle: the displayed values. */
	puzzle: TectonicPuzzle,
	/** The whole state of a game. */
	snapshot: TectonicSnapshot,
	/** The techniques of the logic of the solver. */
	technique: TectonicDeductionTechnique
}