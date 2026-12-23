import type {PuzzleEvent, PuzzleListener, RecordItem} from "./types/history.types"
import type {HintType, SolverResult} from "./types/solver.types"
import type {GamePuzzleBase, GameSnapshotBase, GameSpec, GridSize, SolverConfig} from "./types/game.types"
import {createGrid, every2D, forEach2D, isGridOfSize, map2D, some2D} from "../helpers/grid"
import {validateCoordinates, validateInteger, validateSize} from "../helpers/validate"
import {bits} from "../helpers/bits"

/**
 * The base of the grid games of the library: the state of a game (the cells, the history, the listeners) and
 * everything that does not depend on the rules, written once.
 *
 * A game extends it with a `Spec` (the types of the game, see `GameSpec`) and writes its rules as hooks, the
 * members that start with `_`:
 * - to write (`abstract`): `_createCell`, `_generatePuzzle`, `_parseText`, `_solveGame`, `_validatePuzzleValue`,
 * `validateUserValues`, and the sizes `_minSize` and `_maxSize`;
 * - to write when the game has more than the values and the notes: `_extraPuzzle`, `_loadExtraPuzzle`,
 * `_extraSnapshot`, `_loadExtraSnapshot`, `_validateExtraSnapshot`, `_validateExtraPuzzle`, `_validateExtraConfig`;
 * - to replace when the default does not fit: `_validateSize`, `_toShare`.
 *
 * A value is a number (or `null` for an empty cell), a note is a bit mask, and an empty cell has no note (0).
 *
 * @typeParam Spec - the types of the game: configuration, cell, puzzle, snapshot and techniques
 */
export abstract class GameFacade<Spec extends GameSpec> {

	/**
	 * The number of rows and of columns of the grid; both are 0 while the game is empty. The object is frozen and
	 * replaced (never changed) when the whole game is replaced, so it can be given as it is.
	 */
	protected _size: GridSize = Object.freeze({rows: 0, cols: 0})

	/** The smallest number of rows, and of columns, of a grid of the game. */
	protected readonly abstract _minSize: number
	/** The greatest number of rows, and of columns, of a grid of the game. */
	protected readonly abstract _maxSize: number
	/** The cells of the game, by row then by column. A new array is made when the whole game is replaced. */
	protected _cells: Spec['cell'][][] = []
	/**
	 * The limit of guesses of the game: the search of the solution and the generator never go above it (above it, a
	 * puzzle is not a game any more). It is also the default of the option `maxGuesses`.
	 */
	protected readonly _maxGuesses = 20
	/** True when the puzzle has exactly one solution (within the limit of guesses), `null` while it is not known. */
	protected _isSolvable: boolean | null = null
	/** The unique solution of the puzzle; empty when it is not known, or when there is no unique solution. */
	protected _solution: number[][] = []
	/** The level of the puzzle, kept with the solution; only valid while the solution is known and unique. */
	protected _rating: number | null = null
	/** The number of steps that are undone: 0 is the present, and the steps before this number can be redone. */
	#historyId = 0
	/** The greatest number of steps that the history keeps. */
	#historyMaxSize = 300
	/** The steps of the player, the latest first. A step is the list of the changes of one move. */
	#historyStack: RecordItem[][] = []
	/** The functions given to `onChange`. */
	#listeners = new Set<PuzzleListener>()

	// ---------------------------------------------------------------------------
	// Accessors
	// ---------------------------------------------------------------------------

	/**
	 * The cells of the game, by row then by column. It is the array of the game itself, not a copy:
	 * the cells change when the game changes, and the array is a new one when the whole game is replaced.
	 */
	get grid(): Spec['cell'][][] {
		return this._cells
	}

	/** The number of rows of the grid; 0 while the game is empty. */
	get rows(): number {
		return this._size.rows
	}

	/** The number of columns of the grid; 0 while the game is empty. */
	get cols(): number {
		return this._size.cols
	}

	/**
	 * The size of the grid. The object is frozen and is the same one until the whole game is replaced: it is safe to
	 * keep, and to compare with `===` only to know that the grid was not replaced.
	 *
	 * @returns the number of rows and of columns, both 0 while the game is empty
	 */
	getSize(): GridSize {
		return this._size
	}

	// ---------------------------------------------------------------------------
	// Creating a game
	// ---------------------------------------------------------------------------

	/**
	 * Replaces the game by an empty grid: no value, no note, no sign. The history is emptied.
	 * Tells the listeners with a `grid` event.
	 *
	 * @param size - the size of the grid: a number for a square grid, or the rows and the columns. Each game has its
	 * own sizes (a square from 3 to 9 for Futoshiki, an even square from 4 to 20 for Takuzu)
	 * @returns this game
	 * @throws RangeError if the size is not valid for the game; the game is not changed
	 */
	emptyGrid(size: number | GridSize): this {
		this.#resetGrid(size)

		this._emit({type: 'grid', size: this._size})
		return this
	}

	/**
	 * Prepares an empty grid, without telling the listeners: the public methods that replace the game use it, and tell
	 * the listeners themselves once the game is complete. The cache of the solution and the history are emptied.
	 *
	 * @param size - the size of the grid: a number for a square grid, or an object with `rows` and `cols` (a puzzle works too)
	 * @throws RangeError if the size is not valid for the game; the game is not changed
	 */
	#resetGrid(size: number | GridSize) {
		this._size = Object.freeze(this._validateSize(size))

		this._cells = createGrid<Spec['cell']>(
			this.getSize(),
			(row, col) =>
				this.#createCell(row, col)
		)
		this._isSolvable = null
		this._solution = []
		this.#historyId = 0
		this.#historyStack = []
		this._rating = null
	}

	/**
	 * Hook: builds an empty cell of the game: no displayed value, no value of the player, no note and no
	 * contradiction, with the fields that the game adds. It is called for every cell of a new grid.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns the new cell
	 */
	protected abstract _createCell(row: number, col: number): Spec['cell']

	/**
	 * Builds a cell with `_createCell`, after a check of the coordinates.
	 *
	 * @throws RangeError if the coordinates are not valid
	 */
	#createCell(row: number, col: number): Spec['cell'] {
		validateCoordinates(this.getSize(), row, col)
		return this._createCell(row, col)
	}

	/**
	 * Hook: builds a puzzle with a unique solution. The grid has already been emptied at the wanted size (`getSize`), and the game
	 * can be used to build the puzzle (`setGiven`...).
	 *
	 * @param config - the options, checked and completed with their default values
	 * @returns the puzzle
	 */
	protected abstract _generatePuzzle(config: Spec['config']): Spec['puzzle']

	/**
	 * Replaces the game by a new puzzle with exactly one solution. The history is emptied.
	 * Tells the listeners with a `grid` event, once the puzzle is complete.
	 *
	 * The generation is synchronous. `maxGuesses` (from 0 to 20, the limit of the game) bounds the guesses that the
	 * solver may make to prove the solution: 0 gives a puzzle that the logic alone solves, and a low value (2 for instance)
	 * makes the generation much faster. The uniqueness is proven within that limit, so a puzzle is not always the
	 * smallest one for a solver without any limit. `minDifficulty` asks for a lowest level (0 to 6): the generation
	 * makes new puzzles until one reaches it, up to `maxAttempts`, and keeps the best one otherwise, so the time is
	 * multiplied by the number of attempts. The other options depend on the game (see its `Config` type).
	 *
	 * @param size - the size of the grid, in the sizes of the game: a number for a square grid, or an object with `rows`
	 * and `cols`
	 * @param config - the options of the solver and of the generator; a missing option takes its default value
	 * @returns this game
	 * @throws RangeError if the size (for instance a grid that is not a square, for a game that needs one),
	 * `maxGuesses`, `minDifficulty` or `maxAttempts` is not valid; the game is not changed
	 */
	generate(size: number | GridSize, config?: Partial<Spec['config']>): this {
		this._validateSize(size)

		// Silently (!) get a compatible config
		const validated = this.#validatedConfig(config)

		this.#resetGrid(size)
		this.#loadPuzzle(this._generatePuzzle(validated))

		this._emit({type: 'grid', size: this._size})
		return this
	}

	/**
	 * Hook: reads a text and gives the puzzle that it describes. It must not change the game: the facade loads the
	 * puzzle after that, so a wrong text leaves the game as it was.
	 *
	 * @param text - the text, in the format of the game (see `share`)
	 * @returns the puzzle
	 * @throws Error if the text is not valid; the message should say the line and the column (starting at 1), with the
	 * original error as `cause`
	 */
	protected abstract _parseText(text: string): Spec['puzzle']

	/**
	 * Replaces the game by a puzzle read from a text. The format depends on the game (see `share`, which writes it).
	 * The history is emptied, and the solution is computed. Tells the listeners with a `grid` event, once the text
	 * is read.
	 *
	 * @param text - the puzzle as text
	 * @returns this game
	 * @throws Error if the text is not valid; the message gives the line and the column (starting at 1), and `cause` the
	 * original error. The game is not changed and no event is emitted. A RangeError is thrown when the size of the
	 * puzzle is not valid for the game, and the game is not changed either.
	 */
	parse(text: string): this {
		const puzzle = this._parseText(text)
		this.#loadPuzzle(puzzle)

		this.hasUniqueSolution()

		// Emit the event.
		this._emit({type: 'grid', size: this._size})

		return this
	}

	// ---------------------------------------------------------------------------
	// Loading and saving a game
	// ---------------------------------------------------------------------------

	/**
	 * Gets the puzzle: the displayed values, and what else defines it for the game (the signs of Futoshiki).
	 * It is a copy: changing it does not change the game.
	 *
	 * @param withUserValues - true to put the values of the player in the displayed values, as if they were given
	 * (used to look for a hint); false by default
	 * @returns the puzzle, ready for the solver: the number of rows and of columns, the displayed values, and the extra fields of the game
	 */
	toPuzzle(withUserValues = false): Spec['puzzle'] {
		return {
			rows: this._size.rows,
			cols: this._size.cols,
			givens: map2D(this._cells, cell => {
				return withUserValues ? this.getCellValue(cell) : cell.given
			}),
			...this._extraPuzzle()
		}
	}

	/**
	 * Replaces the game by a puzzle given as data. The history is emptied.
	 * Tells the listeners with a `grid` event.
	 *
	 * @param puzzle - the puzzle, as given by `toPuzzle`
	 * @returns this game
	 * @throws Error if the puzzle is not valid (rows and columns, shape of the arrays, values, and the rules of the
	 * game); the message tells what is wrong, and the game is not changed
	 */
	fromPuzzle(puzzle: Spec['puzzle']): this {
		this.#loadPuzzle(puzzle)
		this._emit({type: 'grid', size: this._size})
		return this
	}

	/**
	 * Replaces the cells by a puzzle: it is checked first, then the grid is made again at the rows and columns of the puzzle, the
	 * displayed values are written, and `_loadExtraPuzzle` adds the rest. The game is not changed when the puzzle is wrong.
	 *
	 * @param puzzle - the puzzle
	 * @throws Error if the puzzle is not valid
	 */
	#loadPuzzle(puzzle: Spec['puzzle']) {
		this.#validatePuzzle(puzzle)
		this.#resetGrid(puzzle)

		forEach2D(this._cells, (cell, row, col) => {
			cell.given = puzzle.givens[row][col]
		})

		this._loadExtraPuzzle(puzzle)
	}

	/**
	 * Hook: what defines the puzzle, besides the rows, the columns and the displayed values (the signs of Futoshiki). It is added to
	 * the puzzle by `toPuzzle`. The default is nothing.
	 *
	 * @returns the extra fields of the puzzle
	 */
	protected _extraPuzzle(): Omit<Spec['puzzle'], keyof GamePuzzleBase> {
		return {} as Omit<Spec['puzzle'], keyof GamePuzzleBase>
	}

	/**
	 * Hook: writes in the cells what `_extraPuzzle` gives. The grid is new and empty, with the rows and columns of the puzzle, and the
	 * puzzle has been checked. The default is nothing.
	 *
	 * @param _puzzle - the puzzle
	 */
	protected _loadExtraPuzzle(_puzzle: Spec['puzzle']): void {
		// nothing by default
	}

	/**
	 * Saves the whole state of the game: the puzzle, and the values and the notes of the player.
	 * The snapshot is a copy, made of numbers, texts and arrays: it can be written as JSON.
	 * The history is not saved.
	 *
	 * @param id - a name for the snapshot, chosen by the caller; the game does not use it
	 * @returns the snapshot
	 */
	toSnapshot(id = ""): Spec['snapshot'] {
		return {
			id,
			puzzle: this.toPuzzle(),
			userValues: createGrid(this.getSize(), (row, col) => this._cells[row][col].userValue),
			userCandidates: createGrid(this.getSize(), (row, col) => this._cells[row][col].userCandidates),
			...this._extraSnapshot()
		}
	}

	/**
	 * Replaces the game by a snapshot, as given by `toSnapshot` (and possibly saved as JSON). The history is
	 * emptied, the contradictions of the values of the player are computed, and the listeners are told once,
	 * with a `grid` event.
	 *
	 * @param snapshot - the snapshot
	 * @returns this game
	 * @throws Error if the snapshot is not valid (see `isValidSnapshot`); the message tells what is wrong, and
	 * the game is not changed
	 */
	fromSnapshot(snapshot: Spec['snapshot']): this {
		this.#validateSnapshot(snapshot)

		this.#loadPuzzle(snapshot.puzzle)
		this._loadExtraSnapshot(snapshot)

		forEach2D(snapshot.userValues, (value, row, col) => {
			this._cells[row][col].userValue = value
			this._cells[row][col].userCandidates = snapshot.userCandidates[row][col]
		})

		this.validateUserValues()

		this._emit({type: 'grid', size: this._size})
		return this
	}

	/**
	 * Hook: the fields that a snapshot has besides the puzzle and the values and notes of the player. The default is nothing.
	 *
	 * @returns the extra fields of the snapshot
	 */
	protected _extraSnapshot(): Omit<Spec['snapshot'], keyof GameSnapshotBase> {
		return {} as Omit<Spec['snapshot'], keyof GameSnapshotBase>
	}

	/**
	 * Hook: writes in the cells the extra fields of a snapshot, after the puzzle is loaded. The default is nothing.
	 *
	 * @param _snapshot - the snapshot, already checked
	 */
	protected _loadExtraSnapshot(_snapshot: Spec['snapshot']): void {
		// nothing by default
	}

	/**
	 * Hook: writes the puzzle as a text. The default writes one line for each row and one character for each cell: the
	 * value, or `_` when it is hidden. A game with more to write, or with values of more than one character, replaces it.
	 *
	 * @returns the text, in the format that `_parseText` reads
	 */
	protected _toShare(): string {
		const output: string[] = []
		for (let row = 0; row < this._size.rows; row++) {
			const line: string[] = []
			for (let col = 0; col < this._size.cols; col++) {
				const cell = this._cells[row][col]
				line.push(cell.given === null ? '_' : String(cell.given))
			}

			output.push(line.join(''))
		}

		return output.join('\n')
	}

	/**
	 * Writes the puzzle as a text, in the format read by `parse`. The values and the notes of the player are never
	 * written. By default, one character for each cell, one line for each row (`_` for an empty cell); a game with
	 * more to write (the signs of Futoshiki) or with values of several characters writes its own format.
	 *
	 * @returns the text; `parse(share())` gives back the same puzzle
	 */
	share(): string {
		return this._toShare()
	}

	// ---------------------------------------------------------------------------
	// Options of the generator
	// ---------------------------------------------------------------------------

	/**
	 * Checks the options of the generator and gives them back with their default values: the options that every game
	 * has (`maxGuesses`, `minDifficulty`, `maxAttempts`, `trackDeductions`), then the ones of the game
	 * (`_validateExtraConfig`).
	 *
	 * @param config - the options; a missing option (or `undefined`) takes its default value
	 * @returns the complete options
	 * @throws RangeError if a number is out of its range (`maxGuesses` from 0 to 20 for instance)
	 * @throws Error if an option has the wrong type
	 */
	#validatedConfig(config?: Partial<Spec['config']>): Spec['config'] {
		const cfg = {
			maxGuesses: this._maxGuesses,
			minDifficulty: 0,
			maxAttempts: 10,
			trackDeductions: false
		}

		if (config === undefined || config === null) return {
			...cfg,
			...this._validateExtraConfig({})
		}

		if (config.maxGuesses !== undefined) {
			if (typeof config.maxGuesses === 'number' &&
				config.maxGuesses >= 0 &&
				config.maxGuesses <= this._maxGuesses
			) cfg.maxGuesses = config.maxGuesses
			else throw new Error('config.maxGuesses must be non negative')
		}

		cfg.minDifficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')

		cfg.maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

		if (config.trackDeductions !== undefined) {
			if (typeof config.trackDeductions === 'boolean') cfg.trackDeductions = config.trackDeductions
			else throw new Error('config.trackDeductions must be a boolean')
		}

		const extraConfig = this._validateExtraConfig(config)

		return {...cfg, ...extraConfig}
	}

	/**
	 * Hook: checks the options that are only the ones of the game, and gives them with their default values. It is also called
	 * with an empty object, to get the defaults.
	 *
	 * @param config - the options given by the caller
	 * @returns the options of the game, complete
	 * @throws if an option is not valid
	 */
	protected _validateExtraConfig(config: Partial<Spec['config']>): Partial<Spec['config']> {
		return config
	}

	/**
	 * Tells if some options of the generator are valid, without changing the game.
	 *
	 * @param config - the options, as given to `generate`
	 * @returns true when `generate` accepts them; false when it would throw
	 */
	isValidConfig(config: Partial<Spec['config']>): boolean {
		try {
			this.#validatedConfig(config)
			return true
		} catch {
			return false
		}
	}

	// ---------------------------------------------------------------------------
	// Validation of the data
	// ---------------------------------------------------------------------------

	/**
	 * Hook: checks a size and gives it as rows and columns. By default, the rows and the columns are each an integer
	 * from `_minSize` to `_maxSize`, and they can differ. A game with another rule calls `super` first, then adds it:
	 * Futoshiki and Takuzu need a square grid (`rows` equal to `cols`), and Takuzu an even one. It is called for a size
	 * given by the caller and for the rows and columns of a puzzle.
	 *
	 * @param size - a number for a square grid, or an object with `rows` and `cols` (a puzzle works too)
	 * @returns the size, as rows and columns
	 * @throws RangeError if the size is not valid
	 */
	protected _validateSize(size: number | GridSize): GridSize {
		if (typeof size === "number") {
			validateSize(size, this._minSize, this._maxSize)
			return {rows: size, cols: size}
		}

		validateSize(size.rows, this._minSize, this._maxSize)
		validateSize(size.cols, this._minSize, this._maxSize)

		return {rows: size.rows, cols: size.cols}
	}

	/**
	 * Hook: tells if a value belongs to the game, for a cell. It is never called with `null` (an empty cell is always
	 * valid), nor with a number that is not an integer. It is the rule of the values, and also of the notes.
	 *
	 * The values of a cell can depend on the cell (the values of a Tectonic cell go up to the size of its region), so
	 * the cell is given. The data of the game are given in two ways: when a puzzle is checked, the cells of the game
	 * are not the ones of the puzzle yet, so the puzzle is given and the game must read it, not its own grid; when a
	 * value is entered, there is no puzzle and the game reads its own grid (`getSize`, `grid`).
	 *
	 * @param value - the value, an integer
	 * @param row - the row of the cell, starting at 0
	 * @param col - the column of the cell, starting at 0
	 * @param puzzle - the puzzle that is being checked, or `undefined` for a value entered in the grid of the game
	 * @returns true if the game accepts the value (1 to the number of rows for Futoshiki, 0 or 1 for Takuzu)
	 */
	protected abstract _validatePuzzleValue(value: number, row: number, col: number, puzzle?: Spec['puzzle']): boolean

	/**
	 * Hook: checks the rules of the puzzle that are not about the values (the signs of Futoshiki). It is called before
	 * the game holds the puzzle: read the size from `puzzle.rows` and `puzzle.cols`, not from `getSize()`. The default
	 * is nothing.
	 *
	 * @param _puzzle - the puzzle
	 * @throws Error if the puzzle is not valid
	 */
	protected _validateExtraPuzzle(_puzzle: Spec['puzzle']): void {
		// nothing by default
	}

	/**
	 * Tells if a value is acceptable: `null`, or an integer that the game accepts.
	 *
	 * @param value - the value
	 * @param row - the row of the cell, starting at 0
	 * @param col - the column of the cell, starting at 0
	 * @param puzzle - the puzzle that is being checked, or `undefined` for a value entered in the grid of the game
	 */
	#isValidValue(value: number | null, row: number, col: number, puzzle?: Spec['puzzle']): boolean {
		return value === null
			|| (
				Number.isInteger(value)
				&& this._validatePuzzleValue(value, row, col, puzzle)
			)
	}

	/**
	 * Checks a value that comes from a caller, for a cell of the grid of the game, and gives it back.
	 *
	 * @param value - the value, or `null` for an empty cell
	 * @param row - the row of the cell, starting at 0
	 * @param col - the column of the cell, starting at 0
	 * @returns the value
	 * @throws RangeError if the value is not `null` or an integer of the game
	 */
	protected _validateValue(value: number | null, row: number, col: number): number | null {
		if (!this.#isValidValue(value, row, col)) throw new RangeError(`Invalid value: ${value}`)
		return value
	}

	/**
	 * Tells if a number is a valid set of notes for a cell: every value of the set belongs to the game.
	 *
	 * @param mask - the notes of a cell
	 * @param row - the row of the cell, starting at 0
	 * @param col - the column of the cell, starting at 0
	 * @param puzzle - the puzzle that is being checked, or `undefined` for the grid of the game
	 */
	#isValidMask(mask: number, row: number, col: number, puzzle?: Spec['puzzle']): boolean {
		return bits.validMask(mask, (value) => this._validatePuzzleValue(value, row, col, puzzle))
	}

	/**
	 * Checks a puzzle: the rows and the columns (`_validateSize`), the shape of the displayed values (an array of `rows`
	 * arrays of `cols` items), the values and the rules of the game (`_validateExtraPuzzle`).
	 *
	 * @param puzzle - the puzzle
	 * @returns the puzzle
	 * @throws RangeError if the rows and the columns are not a valid size of the game
	 * @throws Error if the puzzle is not valid; the message says where
	 */
	#validatePuzzle(puzzle: Spec['puzzle']): Spec['puzzle'] {
		const {rows, cols} = this._validateSize(puzzle)

		if (!isGridOfSize(puzzle.givens, rows, cols)) throw new Error('Puzzle values must be a rectangular grid')

		forEach2D(puzzle.givens, (value, row, col) => {
			if (!this.#isValidValue(value, row, col, puzzle)) throw new Error(`(${row};${col}): value is not compatible`)
		})

		this._validateExtraPuzzle(puzzle)
		return puzzle
	}

	/**
	 * Tells if a puzzle is valid, without changing the game: the rows and the columns, the shape of the arrays, the
	 * values and the rules of the game. A puzzle with no solution, or with several, is a valid puzzle.
	 *
	 * @param puzzle - the puzzle, as given by `toPuzzle`
	 * @returns true when `fromPuzzle` accepts it; false when it would throw
	 */
	isValidPuzzle(puzzle: Spec['puzzle']): boolean {
		try {
			this.#validatePuzzle(puzzle)
			return true
		} catch {
			return false
		}
	}

	/**
	 * Checks a snapshot: the id, the puzzle, the values and the notes of the player (same rows and columns, values of the game,
	 * nothing over a displayed value), then the extra fields (`_validateExtraSnapshot`).
	 *
	 * @param snapshot - the snapshot
	 * @returns the snapshot
	 * @throws Error if the snapshot is not valid; the message says what is wrong
	 */
	#validateSnapshot(snapshot: Spec['snapshot']): Spec['snapshot'] {
		if (typeof snapshot.id !== 'string') throw new Error("Id must be a string")

		this.#validatePuzzle(snapshot.puzzle)

		const {rows, cols} = snapshot.puzzle
		if (!isGridOfSize(snapshot.userValues, rows, cols)) {
			throw new Error(`User value is not a rectangular grid of ${snapshot.puzzle.rows}x${snapshot.puzzle.cols}`)
		}

		if (some2D(snapshot.userValues, (value, row, col) => {
			return snapshot.puzzle.givens[row][col] !== null &&
				snapshot.userValues[row][col] !== null
		})) {
			throw new Error(`UserValues cannot be over a given value.`)
		}

		if (some2D(snapshot.userValues, (value, row, col) => {
			return !this.#isValidValue(value, row, col, snapshot.puzzle)
		})) {
			throw new Error(`UserValues are not compatible`)
		}

		// The notes must have the shape of the grid, belong to the game and be on no given value.
		if (!isGridOfSize(snapshot.userCandidates, rows, cols)) throw new Error(`User candidates value is not a rectangular grid of ${snapshot.puzzle.rows}x${snapshot.puzzle.cols}`)

		forEach2D(snapshot.userCandidates, (candidates, row, col) => {
			if (candidates === 0) return

			if (snapshot.puzzle.givens[row][col] !== null &&
				snapshot.userCandidates[row][col] !== 0) {
				throw new Error(`UserCandidates cannot be over a given value.`)
			}


			if (this.#isValidMask(snapshot.userCandidates[row][col], row, col ,snapshot.puzzle)) return

			throw new Error(`User candidates value (${row}, ${col}) is incorrect`)
		})

		this._validateExtraSnapshot(snapshot)
		return snapshot
	}

	/**
	 * Hook: checks the extra fields of a snapshot, after the common checks. The default is nothing.
	 *
	 * @param _snapshot - the snapshot
	 * @throws Error if an extra field is not valid
	 */
	protected _validateExtraSnapshot(_snapshot: Spec['snapshot']): void {
		// nothing by default
	}

	/**
	 * Tells if a snapshot is valid, without changing the game: a valid puzzle, values and notes of the player of the
	 * same rows and columns and in the values of the game, and nothing of the player on a displayed value.
	 *
	 * @param snapshot - the snapshot, for instance read from a JSON text
	 * @returns true when `fromSnapshot` accepts it; false when it would throw
	 */
	isValidSnapshot(snapshot: Spec['snapshot']): boolean {
		try {
			this.#validateSnapshot(snapshot)
			return true
		} catch {
			return false
		}
	}

	// ---------------------------------------------------------------------------
	// Reading the grid
	// ---------------------------------------------------------------------------

	/**
	 * Gets the value of a cell: the displayed value if there is one, else the value of the player.
	 *
	 * @param cell - the cell
	 * @returns the value, or `null` when the cell is empty
	 */
	getCellValue(cell: Spec['cell']): number | null {
		return cell.given !== null ? cell.given : cell.userValue
	}

	/**
	 * Gets the cells of a row, from left to right.
	 *
	 * @param row - the row
	 * @returns a copy of the row (the cells are the ones of the game)
	 * @throws if the row is not valid
	 */
	getRow(row: number): Spec['cell'][] {
		validateInteger(row, 0, this._size.rows - 1, 'row')
		return [...this._cells[row]]
	}

	/**
	 * Gets the cells of a column, from top to bottom.
	 *
	 * @param col - the column
	 * @returns the cells of the column (they are the ones of the game)
	 * @throws if the column is not valid
	 */
	getColumn(col: number): Spec['cell'][] {
		validateInteger(col, 0, this._size.cols - 1, 'col')
		return this._cells.map(line => line[col])
	}

	/**
	 * Tells if the value of a cell is displayed.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns true if the cell has a displayed value
	 * @throws if the coordinates are not valid
	 */
	isGiven(row: number, col: number): boolean {
		validateCoordinates(this.getSize(), row, col)
		return this._cells[row][col].given !== null
	}

	/**
	 * Tells if a cell has a contradiction, whatever its kind.
	 *
	 * @param cell - the cell
	 * @returns true if the last validation (`validateUserValues`) found a contradiction on this cell
	 */
	hasContradiction(cell: Spec['cell']): boolean {
		return Object.values(cell.contradiction).some(Boolean)
	}

	/**
	 * Gives the cells that have a contradiction, whatever its kind: the ones that the last call of `validateUserValues`
	 * flagged. Nothing is checked again, so the answer is empty until the game was validated, and it can be late after
	 * a move of the player.
	 *
	 * @returns the cells, row by row; the cells are the ones of the game
	 */
	getContradictionCells(): Spec['cell'][] {
		const cells: Spec['cell'][] = []
		forEach2D(this._cells, (cell) => {
			if (this.hasContradiction(cell)) {
				cells.push(cell)
			}
		})

		return cells
	}

	// ---------------------------------------------------------------------------
	// Editing the puzzle
	// ---------------------------------------------------------------------------

	/**
	 * Sets the displayed value of a cell. The solution is forgotten. It is meant for building a puzzle by
	 * hand: the history is not changed and no event is emitted.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param value - a value of the game (1 to the number of rows for Futoshiki, 0 or 1 for Takuzu); `null` removes the value
	 * @returns this game
	 * @throws RangeError if the coordinates or the value are not valid
	 */
	setGiven(row: number, col: number, value: number | null): this {
		validateCoordinates(this.getSize(), row, col)

		// accept 0 to remove the value
		this._validateValue(value, row, col)

		this._cells[row][col].given = value

		// Reset the solution grid
		this._isSolvable = null
		this._solution = []
		this._rating = 0

		return this
	}

	/**
	 * Hides the displayed value of a cell. The solution is forgotten; the history is not changed and no event
	 * is emitted.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws if the coordinates are not valid
	 */
	clearGiven(row: number, col: number): this {
		return this.setGiven(row, col, null)
	}

	// ---------------------------------------------------------------------------
	// The values and the notes of the player
	// ---------------------------------------------------------------------------

	/**
	 * Sets the value entered by the player. The contradictions are not checked: call `validateUserValues`.
	 * The move is kept in the history and the listeners are told (`user` event, source `edit`), unless the
	 * value does not change.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param value - a value of the game (1 to the number of rows for Futoshiki, 0 or 1 for Takuzu); `null` clears the cell
	 * @returns this game
	 * @throws if the coordinates or the value are not valid, or if the cell is a given of the puzzle
	 */
	setUserValue(row: number, col: number, value: number | null): this {
		validateCoordinates(this.getSize(), row, col)

		this._validateValue(value, row, col)

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userValue

		this._cells[row][col].userValue = value
		this._changed([{
			row, col,
			prevValue,
			nextValue: value,
			kind: 'value'
		}])

		return this
	}

	/**
	 * Clears the value entered by the player (same as `setUserValue` with `null`).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws if the coordinates are not valid, or if the cell is a given of the puzzle
	 */
	clearUserValue(row: number, col: number): this {
		this.setUserValue(row, col, null)

		return this
	}

	/**
	 * Adds a value to the notes of a cell, or removes it when it is already noted.
	 * The move is kept in the history and the listeners are told.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param value - the value to note: a value of the game
	 * @returns this game
	 * @throws if the coordinates or the value are not valid, or if the cell is a given of the puzzle
	 */
	toggleUserCandidate(row: number, col: number, value: number) {
		validateCoordinates(this.getSize(), row, col)
		this._validateValue(value, row, col)

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userCandidates
		const nextValue = bits.has(prevValue, value)
			? bits.remove(prevValue, value)
			: bits.add(prevValue, value)

		this._cells[row][col].userCandidates = nextValue
		this._changed([{row, col, prevValue, nextValue, kind: 'candidate'}])


		return this
	}

	/**
	 * Sets the notes of a cell to exactly these values: the previous notes are replaced, not toggled.
	 * It is one move of the history and one event; nothing happens when the notes do not change.
	 * An empty list removes the notes (see `clearUserCandidates`).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @param values - the values to note, in any order; a repeated value counts once
	 * @returns this game
	 * @throws if the coordinates or a value are not valid, or if the cell is a given of the puzzle; the notes are not changed
	 */
	setUserCandidates(row: number, col: number, values: number[]): this {
		validateCoordinates(this.getSize(), row, col)

		values.forEach(value => {
			if (value === null) throw new RangeError("Invalid value: null")
			this._validateValue(value, row, col)
		})

		if (this._cells[row][col].given !== null) throw new Error('Cannot update a given cell value')

		const prevValue = this._cells[row][col].userCandidates
		const nextValue = bits.fromValues(values)

		this._cells[row][col].userCandidates = nextValue
		this._changed([{row, col, prevValue, nextValue, kind: 'candidate'}])

		return this
	}

	/**
	 * Removes the notes of one cell. The value of the player is not touched. It is one move of the history, and
	 * one event; nothing happens when the cell has no note (a cell of the puzzle never has any).
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns this game
	 * @throws RangeError if the coordinates are not valid
	 */
	clearUserCandidates(row: number, col: number): this {
		validateCoordinates(this.getSize(), row, col)
		if (this._cells[row][col].userCandidates === 0) return this

		return this.setUserCandidates(row, col, [])
	}

	/**
	 * Removes the notes of every cell. It is one move of the history, and one event; nothing happens when there
	 * is no note.
	 *
	 * @returns this game
	 */
	clearAllUserCandidates(): this {
		const historyStep: RecordItem[] = []
		forEach2D(this._cells, (cell, row, col) => {
			if (cell.userCandidates !== 0) {
				historyStep.push({
					row, col,
					prevValue: cell.userCandidates,
					nextValue: 0,
					kind: 'candidate'
				})
			}

			cell.userCandidates = 0
		})

		this._changed(historyStep)
		return this
	}

	/**
	 * Gets the notes of a cell.
	 *
	 * @param row - the row of the cell
	 * @param col - the column of the cell
	 * @returns the noted values, in increasing order
	 * @throws if the coordinates are not valid
	 */
	getUserCandidates(row: number, col: number): number[] {
		validateCoordinates(this.getSize(), row, col)

		return bits.values(this._cells[row][col].userCandidates)
	}

	// ---------------------------------------------------------------------------
	// Validation
	// ---------------------------------------------------------------------------

	/**
	 * Validates the values given by the player: the contradictions of every cell are reset, then flagged again
	 * (the rules depend on the game). Only the cells that have a value are checked, and the solution is not used: a
	 * value can be right for the rules and still be wrong (see `checkUserValues`).
	 *
	 * The game does not call it by itself, not even after `undo` or `redo`: the interface decides when to show
	 * the contradictions.
	 *
	 * @returns the cells that have a contradiction, row by row
	 */
	abstract validateUserValues(): Spec['cell'][]

	// ---------------------------------------------------------------------------
	// The solution and the hints
	// ---------------------------------------------------------------------------

	/**
	 * Hook: runs the solver of the game on a puzzle.
	 *
	 * @param puzzle - the puzzle
	 * @param config - the options of the search
	 * @returns the answer of the solver
	 */
	protected abstract _solveGame(
		puzzle: Spec['puzzle'],
		config: Partial<SolverConfig>
	): SolverResult<Spec['technique']>

	/**
	 * Solves the puzzle, with a search limited to 20 guesses (the limit of the game), and keeps the solution when it
	 * is unique. The search runs at every call: use `getSolution` to read the kept answer.
	 *
	 * @returns true if the puzzle has exactly one solution, proven within the limit of guesses
	 */
	hasUniqueSolution(): boolean {
		const result = this._solveGame(
			this.toPuzzle(),
			{maxGuesses: this._maxGuesses}
		)

		if (result.solution === null || !result.unique) {
			this._isSolvable = false
			this._solution = []
			this._rating = null
			return false
		}

		this._isSolvable = true
		this._solution = result.solution
		this._rating = result.difficultyRating

		return true
	}

	/**
	 * Gets the solution of the puzzle. It is computed on the first call, and kept until the puzzle changes
	 * (a given, a sign, or a new grid).
	 *
	 * @returns a copy of the solution, or `null` when the puzzle has no solution, several, or needs more guesses
	 * than the game allows
	 */
	getSolution(): number[][] | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		return createGrid(this.getSize(), (row, col) => this._solution[row][col])
	}

	/**
	 * Gets the level of the puzzle: 0 when the logic alone solves it, then the levels that depend on the game:
	 * - Futoshiki, from 0 to 6: 1 when the logic needs the subsets, then 2 to 6 for 1, 2, 3, 4 and 5 or more guesses;
	 * - Takuzu, from 0 to 5: 1 to 5 for 1, 2, 3, 4 and 5 or more guesses;
	 * - Tectonic, from 0 to 5: 0 to 2 for the logic alone (1 when it needs the technique `neighbour`, 1 more for
	 * `subset`), then 3 to 5 for 1, 2, and 3 or more guesses.
	 *
	 * The level is the one of the puzzle (the displayed values), not of what the player entered. It comes from the
	 * same search as the solution: it is computed on the first call and kept until the puzzle changes (a given, a
	 * sign, or a new grid). Nothing is changed, and no event is emitted.
	 *
	 * @returns the level, or `null` when the puzzle has no solution, several, or needs more guesses than the game allows
	 */
	getDifficulty(): number | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		return this._rating
	}

	/**
	 * Looks for the values of the player that are not the ones of the solution. It is not the same as
	 * `validateUserValues`: a wrong value is found even when it breaks no rule yet. The empty cells and the
	 * displayed values are never reported.
	 *
	 * @returns the cells with a wrong value, row by row; an empty list when all the values are right; `null` when
	 * the puzzle has no unique solution, so nothing can be checked
	 */
	checkUserValues(): Spec['cell'][] | null {
		if (this._isSolvable === null) this.hasUniqueSolution()

		if (!this._isSolvable) return null

		const arr: Spec['cell'][] = []
		forEach2D(this._cells,
			(cell, row, col) => {
				const userValue = this.getCellValue(cell)
				if (userValue !== null && userValue !== this._solution[row][col]) arr.push(cell)
			})

		return arr
	}

	/**
	 * Tells if the grid is solved: every cell holds the value of the solution, displayed or entered by the player.
	 * The solution is computed when it is not known yet.
	 *
	 * @returns true if every cell is right; false while a cell is empty or wrong, and when the puzzle has no unique solution
	 */
	isSolved(): boolean {
		// The solution must already be computed.
		if (this._isSolvable === null) this.hasUniqueSolution()

		if (!this._isSolvable) return false

		return every2D(this._cells, (value, row, col) => this.getCellValue(value) === this._solution[row][col])
	}

	/**
	 * Gives a hint, without changing the game. The hint is, in this order:
	 * - the first wrong value of the player (`kind` is `wrong`), with the right value;
	 * - else the next cell that the logic finds, without any guess (`kind` is the technique of the game). The logic
	 * starts from the displayed values and from the values of the player (they are right, as the wrong ones are
	 * reported first), so a right guess of the player lets it go further. It is a cell that is still empty, and the
	 * same one as long as the player does not fill it.
	 *
	 * @returns the hint, or `null` when there is nothing to say: no unique solution, grid complete, or logic stuck
	 * with the values already written (the next value needs a guess)
	 */
	hint(): HintType<Spec['technique']> | null {
		if (this._isSolvable === null) this.hasUniqueSolution()
		if (!this._isSolvable) return null

		// A wrong value comes first
		const wrong = this.checkUserValues()
		if (wrong !== null && wrong.length > 0) {
			const {row, col} = wrong[0]
			return {row, col, kind: 'wrong', value: this._solution[row][col]}
		}

		// Then the next deduction of the logic, on the grid with the player's values
		const {deductions} = this._solveGame(this.toPuzzle(true), {trackDeductions: true})

		for (const {row, col, value, technique} of deductions) {
			if (this.getCellValue(this._cells[row][col]) === null) {
				return {row, col, kind: technique, value}
			}
		}

		return null
	}

	// ---------------------------------------------------------------------------
	// History
	// ---------------------------------------------------------------------------

	/**
	 * Cancels the last moves of the player (values and notes). The cancelled moves can be redone, until the
	 * player makes a new move. Tells the listeners once (`user` event, source `undo`), with the net change.
	 * The contradictions are not computed again.
	 *
	 * @param steps - the number of moves to cancel; from 1 to what `canUndo` allows (the history keeps 300 moves)
	 * @returns this game
	 * @throws RangeError if there is nothing to cancel, or not so many moves
	 */
	undo(steps = 1): this {
		validateInteger(steps, 1, this.#historyStack.length - this.#historyId, 'history steps')

		const nextHistoryId = this.#historyId + steps
		const historySteps: RecordItem[] = []

		while (this.#historyId < nextHistoryId) {
			const historyStep = this.#historyStack[this.#historyId]
			historyStep.forEach(item => this.#applyRecord(item, item.prevValue))

			this.#historyId++

			// Reverse prevValue and nextValue for undo
			historySteps.push(...historyStep.map(item => {
				const {row, col, prevValue, kind, nextValue} = item
				return {
					row, col, kind, prevValue: nextValue, nextValue: prevValue
				}
			}))
		}

		this._emit({type: 'user', changes: historySteps, source: 'undo'})

		return this
	}

	/**
	 * Does again the moves that `undo` has cancelled. Tells the listeners once (`user` event, source `redo`),
	 * with the net change. The contradictions are not computed again.
	 *
	 * @param steps - the number of moves to do again; from 1 to what `canRedo` allows
	 * @returns this game
	 * @throws RangeError if there is nothing to do again, or not so many moves
	 */
	redo(steps = 1): this {
		validateInteger(steps, 1, this.#historyId, 'history steps')

		const prevHistoryId = this.#historyId - steps
		const historySteps: RecordItem[] = []

		while (this.#historyId > prevHistoryId) {
			this.#historyId--

			const historyStep = this.#historyStack[this.#historyId]

			historyStep.forEach(item => this.#applyRecord(item, item.nextValue))

			historySteps.push(...historyStep)
		}

		this._emit({type: 'user', changes: historySteps, source: 'redo'})
		return this
	}

	/**
	 * Tells if there is a move to cancel.
	 *
	 * @returns true if `undo` can be called
	 */
	canUndo(): boolean {
		return this.#historyId < this.#historyStack.length
	}

	/**
	 * Tells if there is a cancelled move to do again.
	 *
	 * @returns true if `redo` can be called
	 */
	canRedo(): boolean {
		return this.#historyId > 0
	}

	/**
	 * Writes one value of the history in a cell: the value of the player, or the notes.
	 *
	 * @param item - the change that the history keeps
	 * @param value - the value to write: the one before (`undo`) or the one after (`redo`)
	 */
	#applyRecord(item: RecordItem, value: number | null) {
		const cell = this._cells[item.row][item.col]
		if (item.kind === 'value') cell.userValue = value
		else (cell as { userCandidates?: number | null }).userCandidates = value
	}

	/**
	 * To call after a move of the player: the move is kept in the history and the listeners are told (`user` event, source
	 * `edit`). The items that do not change anything are dropped, and nothing happens when none is left.
	 *
	 * @param item - the changes of the move: one entry for each value or each note that changed
	 */
	protected _changed(item: RecordItem[]) {
		const cleanedRecords = item.filter(r => r.prevValue !== r.nextValue)
		if (cleanedRecords.length === 0) return

		this._record(cleanedRecords)
		this._emit({type: 'user', changes: cleanedRecords, source: 'edit'})
	}

	/**
	 * Keeps a move in the history, as the latest one. The moves that were cancelled and not redone are forgotten, and the
	 * history keeps only the last 300 moves.
	 *
	 * @param item - the changes of the move
	 */
	protected _record(item: RecordItem[]): void {

		// Keep the older steps: the steps that were cancelled are dropped.
		if (this.#historyId > 0
		) {
			this.#historyStack = this.#historyStack.splice(this.#historyId)
		}
		this.#historyId = 0

		this.#historyStack.unshift(item)

		// History limit size
		if (this.#historyStack.length > this.#historyMaxSize) {
			this.#historyStack = this.#historyStack.slice(0, this.#historyMaxSize)
		}
	}

	// ---------------------------------------------------------------------------
	// Events
	// ---------------------------------------------------------------------------

	/**
	 * Calls a function every time the game changes, after the change is made:
	 * - a `user` event when the values or the notes of the player change (the player, `undo` or `redo`):
	 * `changes` is the net change of each cell, read only;
	 * - a `grid` event when the whole game is replaced (`emptyGrid`, `generate`, `parse`, `fromPuzzle`,
	 * `fromSnapshot`): read `grid` again.
	 *
	 * The listener is called at once, while the method that changes the game is running, and one time for each
	 * call of the method. A listener that fails does not stop the others (the error is written with
	 * `console.error`). It should not change the game, nor the event. The editing of the puzzle (`setGiven`,
	 * `clearGiven`, and the signs of Futoshiki) tells nothing.
	 *
	 * @param listener - the function to call
	 * @returns a function that removes the listener: call it when the interface is destroyed. Giving the same
	 * function twice registers it once.
	 */
	onChange(listener: PuzzleListener): () => void {
		this.#listeners.add(listener)

		return () => this.#listeners.delete(listener)
	}

	/**
	 * Tells an event to every listener. It is used by the methods that change the game, and by the games that add
	 * their own: it is not meant to be called from an interface. The changes of a `user` event are merged and
	 * frozen, and an event without any net change is not sent. A listener that throws is reported with
	 * `console.error` and does not stop the others.
	 *
	 * @param event - the event
	 */
	protected _emit(event: PuzzleEvent) {
		// Early escape :
		// - no listeners
		// - a user event whose changes cancel out is not emitted
		if (this.#listeners.size === 0) return
		if (event.type === 'user') {
			const changes = this.#mergeChanges(event.changes)
			if (changes.length === 0) return

			changes.forEach(item => Object.freeze(item))
			Object.freeze(changes)
			event.changes = changes
		}

		[...this.#listeners].forEach(callback => {
			try {
				callback({...event})
			} catch (e) {
				console.error(e)
			}
		})
	}

	/**
	 * Merges the changes of an event: one entry for each cell and each kind, from the first value before to the last value
	 * after. The entries that are back to their first value are dropped.
	 *
	 * @param items - the changes, in the order they were made
	 * @returns the net changes
	 */
	#mergeChanges(items: readonly RecordItem[]): readonly RecordItem[] {
		const changes = new Map<string, RecordItem>()

		for (const item of items) {
			const {row, col, kind} = item
			const key = `${row}-${col}:${kind}`

			const value = changes.get(key)
			if (value) {
				value.nextValue = item.nextValue
			} else {
				changes.set(key, {...item})
			}
		}

		return [...changes.values()].filter(value => value.nextValue !== value.prevValue)
	}
}