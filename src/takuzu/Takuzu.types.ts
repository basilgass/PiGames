/** A cell of a Takuzu game. The values are 0 and 1, and `null` is an empty cell. */
export interface TakuzuCell {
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
	/** The contradictions found by the validation of the user values (`validateUserValues`). */
	contradiction: {
		/** The same value is in the same row or in the same column. */
		value: boolean,
	}
}

/** The options of the solver and of the generator of Takuzu. */
export interface TakuzuConfig {
	/**
	 * Used by the solver: allow the logic to use the holes of three or four cells where one value is the only one left.
	 * Without it, such a puzzle needs a guess.
	 *
	 * @default true
	 */
	bigHoles: boolean,
	/**
	 * The maximum number of guesses of one search, from 0 to 20 (the limit of the game). When it is reached, the solver
	 * stops without a verdict (`unresolved`) and never claims uniqueness. 0 means no guess at all: the logic alone.
	 *
	 * @default 20
	 * @throws RangeError when it is not a number from 0 to 20
	 */
	maxGuesses: number,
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
	maxAttempts?: number,
	/**
	 * Used by the solver: list the cells found by the logic in `SolverResult.deductions`.
	 * Off by default, because the generator calls the solver thousands of times.
	 *
	 * @default false
	 */
	trackDeductions: boolean,
}

/** A puzzle as the solver reads it: the size and the displayed values. */
export interface TakuzuPuzzle {
	/** The number of rows (and of columns): an even number, from 4 to 20. */
	size: number,
	/** The displayed values: 0 or 1, and `null` for a hidden value. */
	givens: (number | null)[][],
}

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
export interface TakuzuSnapshot {
	/** A name chosen by the caller (the game does not use it). It can be an empty text. */
	id: string,
	/** The puzzle: the displayed values. */
	puzzle: TakuzuPuzzle,
	/** The values entered by the player (`null` when empty). */
	userValues: (number | null)[][],
	/** The notes of the player, one bit mask per cell (see `TakuzuCell.userCandidates`). */
	userCandidates: number[][]
}


/** The types of the Takuzu game, for `GameFacade`. */
export interface TakuzuSpec {
	/** The options of the solver and of the generator. */
	config: TakuzuConfig,
	/** The contradictions of a cell: one flag, true when a rule is broken. */
	contradiction: {value: boolean},
	/** A cell of the grid. */
	cell: TakuzuCell,
	/** The puzzle: the displayed values. */
	puzzle: TakuzuPuzzle,
	/** The whole state of a game. */
	snapshot: TakuzuSnapshot,
	/** The techniques of the logic of the solver. */
	technique: TakuzuDeductionTechnique
}