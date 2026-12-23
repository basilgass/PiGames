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
 * The options of Tectonic (the regions, and the logic of the solver), with the ones of the solver and of the generator
 * that every game has. All are optional when the options are given (`Partial`): a missing one takes its default value.
 */
export interface TectonicConfig extends GameConfigBase{
	/**
	 * The greatest number of cells of a region, from 5 to 9. It is also the greatest value of the puzzle, and the most
	 * important option for the number of displayed values: about 15 % of the cells with 5, 30 % with 6 and 60 % with 9.
	 * Four cells that touch each other need four different values: with regions of 4 cells at most, almost every region
	 * must have 4 cells, and the generator almost never finds a grid.
	 *
	 * @default 5
	 * @throws RangeError when it is not an integer from 5 to 9
	 */
	maxRegionSize: number,
	/**
	 * True to let the generator make regions of one cell. A region of one cell is always 1, so it gives a value for free.
	 *
	 * @default true
	 * @throws Error when it is not a boolean
	 */
	allowSingletons: boolean,
	/**
	 * Search for the naked subsets (cells of a region sharing the same candidates). It is the last level of the logic
	 * of the solver, and it rarely finds what the other levels leave.
	 *
	 * @default true
	 */
	subsets: boolean,
	/**
	 * Search for the neighbours of a region (a cell that touches every place of a value in a region cannot hold this
	 * value). It is the second level of the logic of the solver: without it, more puzzles need a guess.
	 *
	 * @default true
	 */
	neighbours: boolean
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

/**
 * The techniques of the logic of the solver, by level:
 * - `single` (level 1): the values of the cells that are solved are removed from the cells of their region and from the
 * cells that touch them, and a cell is reduced to the values of its own region;
 * - `hidden single` (level 1): a value that only one cell of a region can hold goes to that cell;
 * - `neighbour` (level 2, option `neighbours`): when every place of a value in a region touches the same cell outside
 * the region, that cell cannot hold the value;
 * - `subset` (level 3, option `subsets`): `n` cells of a region that share the same `n` candidates keep them, and the
 * other cells of the region lose them.
 */
export type TectonicDeductionTechnique = 'single' | 'hidden single' | 'subset' | 'neighbour'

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
