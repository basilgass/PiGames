import type {
	CellTypeBase,
	GameConfigBase,
	GamePuzzleBase,
	GameSnapshotBase,
	GameSpec
} from "../../core/types/game.types"

/** A cell of a Tectonic grid: the common fields of a cell, and the region that it belongs to. */
export interface TectonicCell extends CellTypeBase<TectonicContradiction> {
	/** The region of the cell, a number from 1: the cells with the same number are one region. */
	region: number
}

/** The contradictions of a cell: one flag for each rule, true when the rule is broken. */
export interface TectonicContradiction {
	/** The value is above the number of cells of the region of the cell. */
	value: boolean,
	/** The value is twice in the region of the cell. */
	region: boolean,
	/** The value is on a cell that touches this one, by a side or by a corner. */
	neighbour: boolean,
}

/**
 * The options of the generator of Tectonic, with the ones of the solver and of the generator that every game has.
 * Both are optional when the options are given (`Partial`): a missing one takes its default value.
 */
export interface TectonicConfig extends GameConfigBase{
	/**
	 * The greatest number of cells of a region, from 4 to 9; 5 by default. It is also the greatest value of the puzzle.
	 * Under 4 no grid exists: four cells that touch each other need four different values.
	 */
	maxRegionSize: number,
	/** True to let the generator make regions of one cell; `true` by default. */
	allowSingletons: boolean
}

/**
 * The puzzle alone, as the solver reads it: the rows and the columns, the displayed values, and the regions.
 */
export interface TectonicPuzzle extends GamePuzzleBase{
	/**
	 * The region of every cell, by row then by column: a grid of `rows` rows of `cols` numbers. The numbers go from 1 to
	 * the number of regions with no gap, and the cells of a region are in one piece (they touch by a side).
	 */
	regions: number[][]
}

/** The techniques of the logic of the solver. */
export type TectonicDeductionTechnique = 'single' | 'remaining'

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface TectonicSnapshot extends GameSnapshotBase{
	/** The puzzle: the displayed values and the regions. */
	puzzle: TectonicPuzzle,
}


/** The types of the Tectonic game, for `GameFacade`. */
export interface TectonicSpec extends GameSpec{
	/** The options of the solver and of the generator. */
	config: TectonicConfig,
	/** The contradictions of a cell: one flag for each rule, true when the rule is broken. */
	contradiction: TectonicContradiction,
	/** A cell of the grid. */
	cell: TectonicCell,
	/** The puzzle: the displayed values and the regions. */
	puzzle: TectonicPuzzle,
	/** The whole state of a game. */
	snapshot: TectonicSnapshot,
	/** The techniques of the logic of the solver. */
	technique: TectonicDeductionTechnique
}
