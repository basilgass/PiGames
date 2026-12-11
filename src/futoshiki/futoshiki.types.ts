// ---------------------------------------------------------------------------
// Basic types
// ---------------------------------------------------------------------------


/** An inequality sign between two neighbour cells, or `null` when there is none. */
export type FutoshikiInequalityType = '<' | '>' | null


// ---------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------

/** A cell of a Futoshiki game. */
export interface FutoshikiCell {
	/** Row id. */
	row: number,
	/** Column id. */
	col: number,
	/** The value displayed for the puzzle (`null` when hidden). */
	given: number | null,
	/** The value given by the user (`null` when empty). */
	userValue: number | null,
	/**
	 * The notes of the player: a bit mask where the bit `v` is set when the value `v` is noted.
	 * Use `getUserCandidates` to read it as a list of values.
	 */
	userCandidates: number,
	/** The sign between this cell and the cell on its right. */
	right: FutoshikiInequalityType,
	/** The sign between this cell and the cell below it. */
	bottom: FutoshikiInequalityType,
	/** The contradictions found by the validation of the user values (`validateUserValues`). */
	contradiction: {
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
}

/**
 * A puzzle as the solver reads it: three n x n arrays containing the values and
 * the inequality signs (horizontally and vertically).
 */
export interface FutoshikiPuzzle {
	/** The number of rows (and of columns), from 3 to 9. */
	size: number,
	/** The displayed values, `null` for a hidden value. */
	givens: (number | null)[][],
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
export interface FutoshikiSnapshot {
	/** A name chosen by the caller (the game does not use it). It can be an empty text. */
	id: string,
	/** The puzzle: the displayed values and the signs. */
	puzzle: FutoshikiPuzzle,
	/** The values entered by the player (`null` when empty). */
	userValues: (number | null)[][],
	/** The notes of the player, one bit mask per cell (see `FutoshikiCell.userCandidates`). */
	userCandidates: number[][]
}

// ---------------------------------------------------------------------------
// The options of the solver and of the generator
// ---------------------------------------------------------------------------

/** The options of the solver and of the generator. */
export interface FutoshikiConfig {
	/**
	 * Search for the naked subsets (cells of a row or a column sharing the same candidates).
	 *
	 * @default true
	 */
	subsets: boolean,
	/**
	 * The maximum number of guesses of one search, from 0 to 20 (the limit of the game: above it, a puzzle is not a game any more).
	 * When it is reached, the solver stops without a verdict (`unresolved`) and never claims uniqueness.
	 * 0 means no guess at all: the logic alone. `solveFutoshiki` called alone has no limit by default.
	 *
	 * @default 20
	 * @throws RangeError when it is not a number from 0 to 20
	 */
	maxGuesses: number,
	/**
	 * Used by the generator: the weight of each kind of clue when they are shuffled before being hidden.
	 * The higher the weight, the earlier the clue is tried, so the more likely it is hidden in the final puzzle.
	 * Values at 3 and signs at 1 (default) give few displayed values and many signs. A weight must be a finite
	 * number above 0; a weight that is not given keeps its default.
	 *
	 * @default {values: 3, signs: 1}
	 */
	clueWeight: {
		values: number,
		signs: number
	},
	/**
	 * Used by the solver: list the cells found by the logic in `SolverResult.deductions`.
	 * Off by default, because the generator calls the solver thousands of times.
	 *
	 * @default false
	 */
	trackDeductions: boolean,
	/**
	 * Used by the generator: the lowest level wanted, from 0 to 6 (see `getDifficulty`). The generator makes
	 * new puzzles until one reaches the level, with a limit of attempts (`maxAttempts`); when the limit is
	 * reached, it gives the best puzzle that it made, which can be below the level. Without it (or 0), the first
	 * puzzle is given. The level must be reachable with the other options: from 2, `maxGuesses` must be at least
	 * the level minus 1.
	 *
	 * @default 0
	 * @throws RangeError when it is not an integer from 0 to 6
	 */
	minDifficulty?: number
	/**
	 * Used by the generator: the most puzzles that it makes to reach `minDifficulty`, the first one included.
	 * From 1 to 20, 10 by default. With 1, the first puzzle is given. Every attempt is a whole generation, so the
	 * time is multiplied by the number of attempts that are made: lower it with options that make the generation
	 * slow (a high `maxGuesses` on a large grid). It has no effect without `minDifficulty`.
	 *
	 * @default 10
	 * @throws RangeError when it is not an integer from 1 to 20
	 */
	maxAttempts?: number
}

// ---------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------

/** The way the logic of the solver finds a value. */
export type FutoshikiDeductionTechnique = 'single' | 'inequality' | 'hidden single' | 'subset'


/** The types of the Futoshiki game, for `GameFacade`. */
export interface FutoshikiSpec {
	/** The options of the solver and of the generator. */
	config: FutoshikiConfig,
	/** The contradictions of a cell: the same value in the line, and the four signs. */
	contradiction: { value: boolean, right: boolean, bottom: boolean, left: boolean, top: boolean },
	/** A cell of the grid. */
	cell: FutoshikiCell,
	/** The puzzle: the displayed values and the signs. */
	puzzle: FutoshikiPuzzle,
	/** The whole state of a game. */
	snapshot: FutoshikiSnapshot,
	/** The techniques of the logic of the solver. */
	technique: FutoshikiDeductionTechnique
}