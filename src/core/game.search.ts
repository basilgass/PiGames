import type {GridSize, RowCol, RowColValue, SolverConfig} from "./types/game.types"
import type {GridSolveState, SolveLevel, SolverDeduction, SolverResult} from "./types/solver.types"
import {UnsolvableError} from "./game.errors"
import {createGrid, forEach2D, map2D} from "../helpers/grid"
import {bits} from "../helpers/bits"

/**
 * One search of the solutions of a puzzle on a grid of `rows` x `cols` cells: the part that every game shares.
 *
 * The candidates of each cell are a bit mask (bit `v` is set when the value `v` is still possible), so a cell with
 * a single bit is solved, and an empty mask is a contradiction. The grid is reduced by the logic of the game, level
 * after level, as long as something changes. When the logic is stuck, the cell given by `_chooseGuessCell` is
 * guessed: the grid before the guess goes on a stack, and the values of the cell are tried one after the other,
 * the smallest first (backtracking). The search stops at the second solution, or when `maxGuesses` is reached.
 *
 * A game extends this class and writes the hooks (`_fullMask`, `_initialize`, `_levels`, `_isResolved`,
 * `_chooseGuessCell`, `_restoreGrid`, `_rating`). `_ambiguousCells`, `_guessGrid`, `_popGrid` and `_solution` have a
 * default that fits a grid of masks, and can be overridden. A search is made once: `run` is the only public
 * method, and the instance is not meant to be used again.
 *
 * With the option `trackDeductions`, the cells found by the logic are recorded, until the first guess: what is
 * found in a branch of a guess depends on that guess, so it is never recorded.
 *
 * @typeParam Technique - the names of the techniques of the logic of the game
 * @typeParam Config - the options of the game; `maxGuesses` and `trackDeductions` are the ones used here
 */
export abstract class GridSearch<Technique extends string, Config extends SolverConfig> {

	// ---------------------------------------------------------------------------
	// State of the search
	// ---------------------------------------------------------------------------

	/** The number of rows and of columns of the grid. */
	protected _size: GridSize
	/** The options of the search, with their default values. */
	protected _config: Config
	/** The displayed values of the puzzle (`null` when hidden). A copy: the puzzle is never modified. */
	protected _givens: (number | null)[][] = []
	/** The candidates of every cell, as bit masks. It is the current grid. */
	protected _candidates: number[][] = []
	/** The grids to try after a guess: the grid before the guess, with the cell and its remaining values. */
	protected _gridStack: { row: number, col: number, grid: number[][] }[] = []
	/** The cells found by the logic before the first guess (only with the option `trackDeductions`). */
	protected _deductions: SolverDeduction<Technique>[] = []
	/** The number of guesses of the whole search, in every branch. */
	protected _guesses = 0
	/** The technique that is running: it is the one recorded when a cell gets a single value. */
	protected _technique!: Technique
	/** How many times each technique changed the grid, during the whole search. */
	protected _techniqueCounts: Map<Technique, number> = new Map<Technique, number>()

	/** The levels of the logic of the game, as `_levels` gave them at the start of the search. */
	#levels: SolveLevel<Technique, Config>[] = []

	/**
	 * @param size - the number of rows and of columns of the grid
	 * @param givens - the displayed values of the puzzle, `null` for a hidden value; the array is copied
	 * @param config - the options of the search, with every default value already set
	 */
	constructor(size: GridSize, givens: (number | null)[][], config: Config) {
		this._size = size
		this._config = config
		this._givens = givens.map(row => [...row])
	}

	// ---------------------------------------------------------------------------
	// The search
	// ---------------------------------------------------------------------------

	/**
	 * Runs the search: reduces the grid by logic, guesses when stuck, and goes back to the stacked grids until a
	 * second solution is found or nothing is left to try. The search stops at once when `maxGuesses` is reached.
	 *
	 * @returns the answer of the solver: a solution, its uniqueness, where the puzzle is ambiguous, the deductions,
	 * the number of guesses and the level of the puzzle
	 */
	run(): SolverResult<Technique> {
		this._guesses = 0
		this._deductions = []
		this._techniqueCounts = new Map<Technique, number>()
		this.#levels = this._levels()

		// Solver initialization: a mask for every cell.
		const initial = map2D(this._givens, value => value === null ? this._fullMask() : bits.bit(value))
		this._initialize(initial)

		// Result
		let solution: number[][] | undefined = undefined
		let solutionCount = 0
		let firstAmbiguousCells: RowColValue[] = []
		let aborted = false

		do {
			let validated: GridSolveState

			// On init, the gridStack is empty
			// Afterward, pop a new guessing grid, reducing the grid stack.
			try {
				if (this._gridStack.length > 0) this._popGrid()

				validated = this.#solveGrid()
			} catch (e) {
				// A grid that cannot be restored is a contradiction like any other: this branch is over.
				if (e instanceof UnsolvableError) {
					validated = {result: 'contradiction', cause: [{row: e.cause.row, col: e.cause.col, value: 0}]}
				} else {
					throw e
				}
			}

			if (validated.result === 'resolved') {
				solutionCount++

				if (solution === undefined) {
					solution = this._solution()
				}

			} else if (validated.result === 'ambiguous') {
				// store the ambiguousCells (this is the very first time there are ambiguous cells)
				if (firstAmbiguousCells.length === 0) {
					firstAmbiguousCells = validated.cause
				}

				if (this._guesses >= this._config.maxGuesses) {
					aborted = true
					break
				}

				// apply guess
				this._guesses++
				this._guessGrid()
			} else {
				// This solution is not working.
				if (this._gridStack.length === 0 && solutionCount === 0) {
					return this.#solverResultDefaults({
						ambiguousCells: validated.cause
					})
				}
			}

		} while (this._gridStack.length > 0 && solutionCount < 2)

		if (aborted) {
			return this.#solverResultDefaults()
		}

		if (solutionCount === 1) {
			return this.#solverResultDefaults({
				unique: true,
				unresolved: false,
				solution,
				difficultyRating: this._rating()
			})

		} else if (solutionCount >= 2) {
			return this.#solverResultDefaults({
				unresolved: false,
				solution,
				ambiguousCells: firstAmbiguousCells,
			})
		}

		return this.#solverResultDefaults({
			ambiguousCells: firstAmbiguousCells,
		})
	}

	/**
	 * Applies the logic to the current grid, level after level, and from the first step again after every change.
	 * Between two levels, the grid is checked: when it is resolved, the next levels are not needed. A level that is
	 * linked to an option (`enabledBy`) is skipped when the option is off.
	 * It stops when nothing changes, or when the grid is resolved or contradictory.
	 *
	 * @returns the state of the grid (see `GridSolveState`)
	 */
	#solveGrid(): GridSolveState {
		try {
			let changed = true

			while (changed) {
				changed = false

				for (const level of this.#levels) {
					if (level.enabledBy && !this._config[level.enabledBy]) continue

					for (const step of level.steps) {
						this._technique = step.technique

						if (step.run()) {
							this._techniqueCounts.set(
								step.technique,
								(this._techniqueCounts.get(step.technique) ?? 0) + 1
							)

							changed = true
							break
						}
					}

					if (changed) break

					if (this._isResolved()) return {result: 'resolved', cause: []}
				}

				if (changed) continue

				if (this._config.maxGuesses > 0) {
					const ambiguous = this._ambiguousCells()
					if (ambiguous.length > 0) return {result: 'ambiguous', cause: ambiguous}
				}

				return {result: 'unresolved', cause: []}
			}
		} catch (e) {
			if (e instanceof UnsolvableError) {
				const {row, col} = e.cause
				return {result: 'contradiction', cause: [{row, col, value: 0}]}
			}

			throw new Error(`Unknown error`, {cause: e})
		}

		return {result: 'unresolved', cause: []}
	}

	/**
	 * The answer of the solver for a search that did not find one solution: no solution and no verdict, with
	 * what the search knows. The values given replace the defaults.
	 *
	 * @param result - the fields that differ from the defaults
	 * @returns the whole answer
	 */
	#solverResultDefaults(result?: Partial<SolverResult<Technique>>): SolverResult<Technique> {
		return Object.assign({},
			{
				unique: false,
				unresolved: true,
				solution: null,
				deductions: this._deductions,
				ambiguousCells: [],
				guesses: this._guesses,
				difficultyRating: null
			},
			result)
	}

	// ---------------------------------------------------------------------------
	// Hooks that a game must write
	// ---------------------------------------------------------------------------

	/**
	 * The mask of a cell that has no displayed value: every value that the game accepts.
	 *
	 * @returns the mask
	 */
	protected abstract _fullMask(): number

	/**
	 * Prepares the search of the game: the first grid goes in `_candidates`, and the counters and the stacks of the
	 * game are set again. Called once, at the start of `run`.
	 *
	 * @param grid - the mask of every cell: a single value for a displayed value, `_fullMask` for the others
	 */
	protected abstract _initialize(grid: number[][]): void

	/**
	 * The logic of the game, in the order that it is tried. A level is a list of steps; the first step that changes
	 * the grid starts everything again. The levels are tried in the order given, and a level can depend on an
	 * option of the game.
	 *
	 * @returns the levels of the logic
	 */
	protected abstract _levels(): SolveLevel<Technique, Config>[]

	/**
	 * Tells if the grid is complete and respects every rule of the game.
	 *
	 * @returns true if the grid is resolved
	 */
	protected abstract _isResolved(): boolean

	/**
	 * Chooses the cell to guess when the logic is stuck, among the cells that have more than one candidate.
	 *
	 * @returns the cell, or `null` when there is none (it should not happen when the grid is ambiguous)
	 */
	protected abstract _chooseGuessCell(): RowCol | null

	/**
	 * Sets the current grid again from a grid of the stack, with the guess made on a cell. The game also restores
	 * what it keeps next to the grid (counters, stacks of singles).
	 *
	 * @param grid - the grid that was stacked, the cell still holds every value to try
	 * @param row - the row of the guessed cell
	 * @param col - the column of the guessed cell
	 * @param value - the value of the guess
	 * @throws UnsolvableError if the guess breaks a rule at once: it is handled as a contradiction
	 */
	protected abstract _restoreGrid(grid: number[][], row: number, col: number, value: number): void

	/**
	 * The level of the puzzle, from the search that was just made: called when the puzzle has exactly one solution,
	 * after the whole search (so `_guesses` and `_techniqueCounts` are final).
	 *
	 * @returns the level
	 */
	protected abstract _rating(): number

	// ---------------------------------------------------------------------------
	// Steps with a default behaviour
	// ---------------------------------------------------------------------------

	/**
	 * Lists the cells that have more than one candidate. It is the cause of an `ambiguous` state.
	 *
	 * @returns the cells, row by row, with their mask
	 */
	protected _ambiguousCells(): RowColValue[] {
		const ambiguous: RowColValue[] = []
		forEach2D(this._candidates, (mask, row, col) => {
			if (!bits.isSingle(mask)) ambiguous.push({row, col, value: mask})
		})

		return ambiguous
	}

	/**
	 * Makes a guess: the cell given by `_chooseGuessCell` is stacked with a copy of the current grid. Its values
	 * are tried by `_popGrid`. The counter of guesses is already increased by `run`.
	 *
	 * @throws Error if the game gives no cell
	 */
	protected _guessGrid(): void {
		const cell = this._chooseGuessCell()

		if (cell === null) throw new Error("Guess cell not found.")

		const grid = createGrid(
			this._size,
			(row, col) => this._candidates[row][col]
		)

		this._gridStack.push({row: cell.row, col: cell.col, grid})
	}

	/**
	 * Restores the last stacked grid and tries the smallest remaining value of its cell (`_restoreGrid`).
	 * The grid goes back on the stack while the cell still has values to try. Nothing is done when the stack is empty.
	 *
	 * @throws UnsolvableError if the cell has no value left, or if the game cannot restore the grid
	 */
	protected _popGrid(): void {
		if (this._gridStack.length === 0) {
			// INFO : No grid anymore ! WHAT TO DO?
			return
		}

		// Get the new grid.
		const {row, col, grid} = this._gridStack.pop()!

		// The cell is the last one to manage.
		const lowest = bits.lowest(grid[row][col])
		if (lowest === null) throw new UnsolvableError({row, col})

		try {
			this._restoreGrid(grid, row, col, lowest)
		}finally{
			// Remove the smaller value from the "guess grid"
			grid[row][col] = bits.remove(grid[row][col], lowest)

			// There is still some more guess to do - add it again.
			if (grid[row][col] !== 0) {
				this._gridStack.push({row, col, grid})
			}
		}
	}

	/**
	 * Reads the solution from the current grid, when it is resolved: the single value of every cell.
	 *
	 * @returns the grid of the values
	 */
	protected _solution(): number[][] {
		return createGrid(
			this._size,
			(row, col) => bits.single(this._candidates[row][col])
		)
	}
}
