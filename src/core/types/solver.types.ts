import type {RowColValue} from "./game.types"

/** A cell that the logic of the solver has found, with the value and the technique that found it. */
export interface SolverDeduction<T> {
	/** The row of the cell, starting at 0. */
	row: number,
	/** The column of the cell, starting at 0. */
	col: number,
	/** The value of the cell, the same as in the solution. */
	value: number,
	/** The technique of the logic that found the value. */
	technique: T
}

/** The answer of the solver. */
export interface SolverResult<DeductionsNamesType> {
	/** A solution (the first one found), or `null` when there is none or when the search stopped early. */
	solution: number[][] | null,
	/** True only when the puzzle has exactly one solution, proven by the whole search. */
	unique: boolean,
	/**
	 * - several solutions: the ambiguous cells of the first grid that needed a guess
	 * - no solution: the cell where the contradiction was found (its `value` is a mask of 0: no value is possible)
	 * - otherwise: empty
	 */
	ambiguousCells: RowColValue[],
	/**
	 * True when no solution was found: the puzzle is contradictory (`ambiguousCells` holds one cell
	 * where the contradiction was found), or the search stopped early because `maxGuesses` is 0 or reached
	 * (`ambiguousCells` is empty).
	 */
	unresolved: boolean,
	/**
	 * With the option `trackDeductions`: the cells found by the logic before the first guess, in the order they
	 * are found, each one once. They are the same with or without guesses, and the cells that are given are never
	 * listed. Empty without the option.
	 */
	deductions: SolverDeduction<DeductionsNamesType>[]
	/**
	 * The number of guesses of the whole search: every time the solver was stuck and had to try the values of a
	 * cell, it counts one, in any branch. It is the same as the number of guesses needed when `unique` is true
	 * (the search then goes through the whole tree), and it stops at `maxGuesses` when the search is interrupted.
	 * 0 means that the logic alone solved the puzzle.
	 */
	guesses: number
	/**
	 * The level of the puzzle, given by the same search, with the default options and no limit of guesses:
	 * - Futoshiki, from 0 to 6: 0 when the basic logic is enough (singles, inequalities, hidden singles), 1 when
	 * the logic needs the subsets, then 2 to 6 for 1, 2, 3, 4, then 5 or more guesses
	 * - Takuzu, from 0 to 5: 0 without a guess, then 1 to 5 for 1, 2, 3, 4, then 5 or more guesses
	 *
	 * `null` when the puzzle is not proven unique (several solutions, none, or a search stopped early).
	 * The level is the one of the search that was made: it follows the options. Without `subsets`, a puzzle that
	 * needs them is rated by its guesses, so the level is the one of the default options only with them.
	 */
	difficultyRating: number | null
}

/** The state of a grid after the logic has been applied as far as it goes. */
export interface GridSolveState {
	/**
	 * - `resolved`: every cell has a single value and every rule is respected
	 * - `ambiguous`: stuck, a guess is needed
	 * - `contradiction`: the grid cannot be solved
	 * - `unresolved`: stuck, and guesses are disabled
	 */
	result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved',
	/**
	 * The ambiguous cells (`ambiguous`), with their mask of candidates, or the cell of the contradiction
	 * (`contradiction`), with a mask of 0.
	 */
	cause: RowColValue[]
}


/** What a hint is about: a value of the player that is wrong, or the technique that finds the next value. */
export type HintKind<T> = 'wrong' | T

/** A hint: the cell to look at, its right value, and why. */
export interface HintType<T> {
	/** The row of the cell, starting at 0. */
	row: number,
	/** The column of the cell, starting at 0. */
	col: number,
	/** The value of the solution for this cell. */
	value: number,
	/** `wrong` for a wrong value of the player, otherwise the technique of the logic that finds the value. */
	kind: HintKind<T>
}

/** One technique of the logic of a game, as the search runs it. */
export interface SolveStep<Technique> {
	/** The name of the technique, recorded with the cells that it finds. */
	technique: Technique,
	/**
	 * Applies the technique to the whole grid.
	 *
	 * @returns true if something changed in the grid
	 * @throws UnsolvableError if the grid has a contradiction
	 */
	run: () => boolean
}

/**
 * A group of techniques of the logic of a game. The search tries the steps of a level in order, and starts again
 * from the first step after every change. When no step of a level changes anything, the grid is checked (it can be
 * resolved) before the next level.
 */
export interface SolveLevel<Technique, Config> {
	/** The name of an option of the game: the level is only used when this option is on. Always used when missing. */
	enabledBy?: keyof Config,
	/** The techniques of the level, in the order that they are tried. */
	steps: SolveStep<Technique>[]
}