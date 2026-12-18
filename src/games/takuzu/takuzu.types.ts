import type {
	CellTypeBase,
	GameConfigBase,
	GamePuzzleBase,
	GameSnapshotBase,
	GameSpec
} from "../../core/types/game.types"

/** A cell of a Takuzu game. The values are 0 and 1, and `null` is an empty cell. */
export interface TakuzuCell extends CellTypeBase<TakuzuContradiction> {}

export interface TakuzuContradiction {
	/** The same value is in the same row or in the same column. */
	value: boolean,
}

/** The options of the solver and of the generator of Takuzu. */
export interface TakuzuConfig extends GameConfigBase{
	/**
	 * Used by the solver: allow the logic to use the holes of three or four cells where one value is the only one left.
	 * Without it, such a puzzle needs a guess.
	 *
	 * @default true
	 */
	bigHoles: boolean,
}

/**
 * A puzzle as the solver reads it: the number of rows and of columns (equal, even, from 4 to 20) and the displayed
 * values: 0 or 1, and `null` for a hidden value.
 */
export interface TakuzuPuzzle extends GamePuzzleBase{}

/**
 * The way the logic of the solver finds a value:
 * - `single`: no three equal values in a row; a pair (`00_`) or a hole (`0_0`) forces the cell next to it;
 * - `remaining`: a row or a column already holds all its 0 (or all its 1), so the empty cells take the other value;
 * - `hole`: one value is left to place, and a hole of three or four empty cells cannot hold it in the middle, so the
 * ends of the hole take the other value.
 */
export type TakuzuDeductionTechnique = 'single' | 'hole' | 'remaining'

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface TakuzuSnapshot extends GameSnapshotBase{
	/** The puzzle: the displayed values. */
	puzzle: TakuzuPuzzle,
}


/** The types of the Takuzu game, for `GameFacade`. */
export interface TakuzuSpec extends GameSpec{
	/** The options of the solver and of the generator. */
	config: TakuzuConfig,
	/** The contradictions of a cell: one flag, true when a rule is broken. */
	contradiction: TakuzuContradiction,
	/** A cell of the grid. */
	cell: TakuzuCell,
	/** The puzzle: the displayed values. */
	puzzle: TakuzuPuzzle,
	/** The whole state of a game. */
	snapshot: TakuzuSnapshot,
	/** The techniques of the logic of the solver. */
	technique: TakuzuDeductionTechnique
}