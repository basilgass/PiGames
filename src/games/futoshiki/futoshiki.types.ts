// ---------------------------------------------------------------------------
// Basic types
// ---------------------------------------------------------------------------


import type {
	CellTypeBase,
	GameConfigBase,
	GamePuzzleBase,
	GameSnapshotBase,
	GameSpec
} from "../../core/types/game.types"

/** An inequality sign between two neighbour cells, or `null` when there is none. */
export type FutoshikiInequalityType = '<' | '>' | null


// ---------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------

/** A cell of a Futoshiki game. */
export interface FutoshikiCell extends CellTypeBase<FutoshikiContradiction>{
	/** The sign between this cell and the cell on its right. */
	right: FutoshikiInequalityType,
	/** The sign between this cell and the cell below it. */
	bottom: FutoshikiInequalityType,
}

export interface FutoshikiContradiction {
	/** The same value is in the same row or in the same column. */
	value: boolean,
	/** The sign on the right of the cell is not respected. */
	right: boolean,
	/** The sign on the left of the cell (stored by its left neighbour) is not respected. */
	left: boolean,
	/** The sign below the cell is not respected. */
	bottom: boolean,
	/** The sign above the cell (stored by its upper neighbour) is not respected. */
	top: boolean,
}
/**
 * A puzzle as the solver reads it: the number of rows and of columns (equal, from 3 to 9), and three n x n arrays
 * containing the values and the inequality signs (horizontally and vertically).
 */
export interface FutoshikiPuzzle extends GamePuzzleBase {
	/** The signs between neighbour cells, each one stored once: on the left (or upper) cell of the pair. */
	inequalities: {
		/** The sign between a cell and the cell on its right (`null` on the last column). */
		right: FutoshikiInequalityType[][]
		/** The sign between a cell and the cell below it (`null` on the last row). */
		bottom: FutoshikiInequalityType[][]
	}
}

/**
 * The whole state of a game, made of numbers, texts and arrays only: it can be saved as JSON and restored with
 * `fromSnapshot`. The solution and the contradictions are not saved, they are computed again.
 */
export interface FutoshikiSnapshot extends GameSnapshotBase{
	/** The puzzle: the displayed values and the signs. */
	puzzle: FutoshikiPuzzle,
}

// ---------------------------------------------------------------------------
// The options of the solver and of the generator
// ---------------------------------------------------------------------------

/** The options of the solver and of the generator. */
export interface FutoshikiConfig extends GameConfigBase{
	/**
	 * Search for the naked subsets (cells of a row or a column sharing the same candidates).
	 *
	 * @default true
	 */
	subsets: boolean,
	/**
	 * Used by the generator: the weight of each kind of clue when they are shuffled before being hidden.
	 * The higher the weight, the earlier the clue is tried, so the more likely it is hidden in the final puzzle.
	 * Values at 3 and signs at 1 (default) give few displayed values and many signs. A weight must be a finite
	 * number above 0; a weight that is not given keeps its default.
	 *
	 * @default {values: 3, signs: 1}
	 */
	clueWeight: {
		/** The weight of the displayed values. */
		values: number,
		/** The weight of the inequality signs. */
		signs: number
	},
}

// ---------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------

/** The way the logic of the solver finds a value. */
export type FutoshikiDeductionTechnique = 'single' | 'inequality' | 'hidden single' | 'subset'


/** The types of the Futoshiki game, for `GameFacade`. */
export interface FutoshikiSpec extends GameSpec{
	/** The options of the solver and of the generator. */
	config: FutoshikiConfig,
	/** The contradictions of a cell: the same value in the line, and the four signs. */
	contradiction: FutoshikiContradiction,
	/** A cell of the grid. */
	cell: FutoshikiCell,
	/** The puzzle: the displayed values and the signs. */
	puzzle: FutoshikiPuzzle,
	/** The whole state of a game. */
	snapshot: FutoshikiSnapshot,
	/** The techniques of the logic of the solver. */
	technique: FutoshikiDeductionTechnique
}