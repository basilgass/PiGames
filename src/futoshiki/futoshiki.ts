import type {
    CellDirection,
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiInequalityType,
    FutoshikiPuzzle,
    FutoshikiSnapshot,
    HintType,
    PuzzleEvent,
    PuzzleListener,
    RecordItem
} from "./futoshiki.types"
import {createGrid, every2D, forEach2D, getAdjacentCells, getOrthogonals, isGridSquare, map2D} from "../grid"
import {validateInteger, validateSize} from "../validate"
import {generateFutoshikiPuzzle} from "./futoshiki.generator"
import {solveFutoshiki} from "./futoshiki.solver"
import {bits} from "../bits"

/**
 * A Futoshiki game: a grid of cells, with displayed values (givens), inequality signs
 * between neighbour cells, and the values and the notes entered by the player.
 *
 * Rows and columns start at 0. The size of the grid is from 3 to 9.
 *
 * A new game is empty (size 0): fill it with `generate`, `parse`, `fromPuzzle`, `fromSnapshot` or `emptyGrid`.
 * The solution is computed on demand and forgotten as soon as the puzzle changes.
 *
 * The game keeps a history of the player's moves (`undo`, `redo`) and tells its changes to the listeners given
 * to `onChange`. It never draws anything: an interface reads `grid`, and reads it again when it is told so.
 *
 * `grid` is the array that the game works on, not a copy. When the whole game is replaced (`emptyGrid`,
 * `generate`, `parse`, `fromPuzzle`, `fromSnapshot`), the array is a new one: read `grid` again after the
 * `grid` event of `onChange`.
 */
export class Futoshiki {
    /** The number of rows (and of columns) of the grid; 0 while the game is empty. */
    #size = 0
    /** The smallest size of a grid. */
    readonly #minSize = 3
    /** The greatest size of a grid. */
    readonly #maxSize = 9
    #cells: FutoshikiCell[][] = []

    /** True when the puzzle has exactly one solution, `null` while it is not known. */
    #isSolvable: boolean | null = null
    /** The unique solution of the puzzle; empty when it is not known, or when there is no unique solution. */
    #solution: number[][] = []
    /** The level of the puzzle, kept with the solution; only valid while the solution is known and unique. */
    #rating: number | null = null

    /** The number of steps that are undone: 0 is the present, and the steps before this number can be redone. */
    #historyId = 0
    /** The greatest number of steps that the history keeps. */
    #historyMaxSize = 300
    /** The steps of the player, the latest first. A step is the list of the changes of one move. */
    #historyStack: RecordItem[][] = []

    /** The functions given to `onChange`. */
    #listeners = new Set<PuzzleListener>()

    /** Creates an empty game, without any grid. */
    constructor() {
        return this
    }

    // ---------------------------------------------------------------------------
    // Accessors
    // ---------------------------------------------------------------------------

    /**
     * The cells of the game, by row then by column. It is the array of the game itself, not a copy:
     * the cells change when the game changes, and the array is a new one when the whole game is replaced.
     */
    get grid(): FutoshikiCell[][] {
        return this.#cells
    }

    /** The number of rows (and of columns) of the grid; 0 while the game is empty. */
    get size(): number {
        return this.#size
    }

    // ---------------------------------------------------------------------------
    // Creating a game
    // ---------------------------------------------------------------------------

    /**
     * Replaces the game by an empty grid: no value, no sign. The history is emptied.
     * Tells the listeners with a `grid` event.
     *
     * @param size - the size of the grid, from 3 to 9
     * @returns this game
     * @throws RangeError if the size is not valid; the game is not changed
     */
    emptyGrid(size: number): this {
        this.#resetGrid(size)

        this.#emit({type: 'grid', size: this.#size})
        return this
    }

    /**
     * Replaces the game by a new puzzle with exactly one solution. The history is emptied.
     * Tells the listeners with a `grid` event, once the puzzle is complete.
     *
     * The generation is synchronous. With the default options, a 9x9 grid can take a few seconds: a low
     * `maxGuesses` (2 for instance) makes it much faster, and the puzzle still has exactly one solution.
     * `guesses: false` gives a puzzle that the logic alone solves. `minDifficulty` asks for a lowest level (0 to
     * 6): the generation makes new puzzles until one reaches it, up to a limit of attempts, and keeps the best
     * one otherwise, so the time is multiplied by the number of attempts. See `FutoshikiConfig`.
     *
     * @param size - the size of the grid, from 3 to 9
     * @param config - the options given to the solver and to the generator (see `FutoshikiConfig`)
     * @returns this game
     * @throws RangeError if the size, `minDifficulty` or `maxAttempts` is not valid; the game is not changed
     */
    generate(size: number, config?: Partial<FutoshikiConfig>): this {

        // Silently (!) get a compatible config
        const validated = this.#validatedConfig(config)

        this.#resetGrid(size)
        this.#loadPuzzle(generateFutoshikiPuzzle(this, validated))

        this.#emit({type: 'grid', size: this.#size})
        return this
    }

    #validatedConfig(config: Partial<FutoshikiConfig> | undefined | null): FutoshikiConfig {
        const cfg: FutoshikiConfig = {
            subsets: true,
            guesses: true,
            maxGuesses: Infinity,
            clueWeight: {values: 3, signs: 1},
            minDifficulty: 0,
            maxAttempts: 10,
            trackDeductions: false
        }

        if (config === undefined || config === null) return cfg

        if (config.subsets !== undefined) {
            if (typeof config.subsets === 'boolean') cfg.subsets = config.subsets
            else throw new Error('config.subsets must be a boolean')
        }

        if (config.guesses !== undefined) {
            if (typeof config.guesses === 'boolean') cfg.guesses = config.guesses
            else throw new Error('config.guesses must be a boolean')
        }

        if (config.maxGuesses !== undefined) {
            if (typeof config.maxGuesses === 'number' && config.maxGuesses >= 0) cfg.maxGuesses = config.maxGuesses
            else throw new Error('config.maxGuesses must be non negative')
        }

        cfg.minDifficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')

        cfg.maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

        if (config.trackDeductions !== undefined) {
            if (typeof config.trackDeductions === 'boolean') cfg.trackDeductions = config.trackDeductions
            else throw new Error('config.trackDeductions must be a boolean')
        }

        if (config.clueWeight) {
            if (config.clueWeight.values !== undefined) {
                if (Number.isFinite(config.clueWeight.values) && config.clueWeight.values > 0) cfg.clueWeight.values = config.clueWeight.values
                else throw new Error(`The weight ( ${config.clueWeight.values} ) is not valid`)
            }

            if (config.clueWeight.signs !== undefined) {
                if (Number.isFinite(config.clueWeight.signs) && config.clueWeight.signs > 0) cfg.clueWeight.signs = config.clueWeight.signs
                else throw new Error(`The weight ( ${config.clueWeight.signs} ) is not valid`)
            }
        }

        return cfg
    }

    /**
     * Replaces the game by a puzzle read from a text of 2n-1 lines of 2n-1 characters (lines may be shorter,
     * they are padded). The history is emptied, and the solution is computed.
     * Tells the listeners with a `grid` event, once the text is read.
     *
     * Lines and columns of the text start at 0:
     * - even line, even column: a value from 1 to n, or `_` for an empty cell (0 and a space are read as empty too)
     * - even line, odd column: `<`, `>` or a space (sign between two cells of a row)
     * - odd line, even column: `^` (the upper cell is lower), `v` (the upper cell is greater) or a space
     * - odd line, odd column: a space
     *
     * @param text - the puzzle as text
     * @returns this game
     * @throws Error if the text is not valid; the message gives the line and the column. The game is not changed
     * and no event is emitted. A RangeError is thrown when the size is not valid, and the game is not changed either.
     */
    parse(text: string): this {

        const lines = text.split(/\r?\n/)

        const lineCount = lines.length

        if (lineCount % 2 === 0) throw new Error("There must be an odd number of lines.")

        lines.forEach((line, i) => {
            if (line.length > lineCount) throw new Error(`Line ${i + 1} must have at most ${lineCount} characters.`)
        })

        const grid = lines.map(line => line.padEnd(lineCount).split(''))
        const size = (grid.length + 1) / 2

        function toSign(value: string, direction: 'right' | 'bottom'): FutoshikiInequalityType {
            if (value === ' ') return null

            if (direction === 'bottom') {
                if (value === '^') return '<'
                if (value === 'v') return '>'

                throw new Error("Inequality sign must be '^', 'v' or ' ' (empty space)")
            }

            if (value === '>' || value === '<') return value

            throw new Error("Inequality sign must be '<', '>' or ' ' (empty space)")
        }

        const validatedGrid = every2D(grid, (value, row, col) => {
            try {
                // Given value or empty.
                if (row % 2 === 0 && col % 2 === 0) {
                    if (value === '_' || value === ' ') {
                        return true
                    } else if (!isNaN(+value)) {
                        return validateInteger(+value, 0, size, 'given') >= 0
                    }

                    throw new Error(`must be a value between 0 and ${size}, "_" or " "`)
                }

                // Inequalities
                if (row % 2 === 0 && col % 2 === 1) {
                    toSign(value, 'right')
                    return true
                }
                if (row % 2 === 1 && col % 2 === 0) {
                    toSign(value, 'bottom')
                    return true
                }
                if (row % 2 === 1 && col % 2 === 1 && value !== ' ') throw new Error('No sign at intersection')

                return true
            } catch (e) {
                const reason = e instanceof Error ? e.message : String(e)
                throw new Error(`Line ${row + 1}, column ${col + 1} : ${reason}`, {cause: e})
            }
        })

        // This should not happen, as an error should already be triggered.
        if (!validatedGrid) throw new Error('The string value is not parseable.')

        this.#resetGrid(size)
        forEach2D(grid, (value, row, col) => {
                if (row % 2 === 0 && col % 2 === 0) {
                    if (value === '_') {
                        this.clearGiven(row / 2, col / 2)
                    } else {
                        this.setGiven(row / 2, col / 2, +value)
                    }
                }
                if (row % 2 === 0 && col % 2 === 1) {
                    this.setSign(row / 2, (col - 1) / 2, toSign(value, 'right'), 'right')
                }
                if (row % 2 === 1 && col % 2 === 0) {
                    this.setSign((row - 1) / 2, col / 2, toSign(value, 'bottom'), 'bottom')
                }
            }
        )

        // Check if the puzzle is solvable (if so, stores also the unique grid)
        this.hasUniqueSolution()

        // Emit the event.
        this.#emit({type: 'grid', size: this.#size})

        return this
    }

    /**
     * Prepares an empty grid, without telling the listeners: the public methods that replace the game
     * use it, and tell the listeners themselves once the game is complete.
     * The cache of the solution and the history are emptied.
     *
     * @param size - the size of the grid
     * @throws RangeError if the size is not valid; the game is not changed
     */
    #resetGrid(size: number) {
        this.#size = validateSize(size, this.#minSize, this.#maxSize)
        this.#cells = createGrid<FutoshikiCell>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col)
        )
        this.#isSolvable = null
        this.#solution = []
        this.#historyId = 0
        this.#historyStack = []
    }

    /**
     * Creates a cell, without sign and without contradiction.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param given - the displayed value
     * @returns the new cell
     * @throws if the coordinates are not valid
     */
    #createCell(row: number, col: number, given = 0): FutoshikiCell {
        this.validateCoordinates(row, col)
        return {
            row, col, given,
            userValue: 0,
            userCandidates: 0,
            right: null,
            bottom: null,
            contradiction: {
                value: false,
                bottom: false,
                top: false,
                left: false,
                right: false
            }
        }
    }

    // ---------------------------------------------------------------------------
    // Loading and saving a game
    // ---------------------------------------------------------------------------

    /**
     * Replaces the game by a puzzle given as data. The history is emptied.
     * Tells the listeners with a `grid` event.
     *
     * @param puzzle - the puzzle, as given by `toPuzzle`
     * @returns this game
     * @throws Error if the puzzle is not valid (size, dimensions, values, signs on the last column or row);
     * the message tells what is wrong, and the game is not changed
     */
    fromPuzzle(puzzle: FutoshikiPuzzle): this {
        this.#loadPuzzle(puzzle)
        this.#emit({type: 'grid', size: this.#size})
        return this
    }

    /**
     * Checks a puzzle, then replaces the game by it, without telling the listeners.
     * Nothing is changed when the puzzle is not valid.
     *
     * @param puzzle - the puzzle
     * @throws Error if the puzzle is not valid
     */
    #loadPuzzle(puzzle: FutoshikiPuzzle) {
        const validated = this.#validatePuzzle(puzzle)
        if (validated !== true) throw new Error(`The puzzle data is not correct: ${validated}`)

        this.#resetGrid(puzzle.size)

        forEach2D(this.#cells, (cell, row, col) => {
            cell.given = puzzle.givens[row][col]
            cell.right = puzzle.inequalities.right[row][col]
            cell.bottom = puzzle.inequalities.bottom[row][col]
        })
    }

    /**
     * Checks the data of a puzzle: the size, the dimensions of the three arrays, the displayed values (0 to the
     * size), and the signs (`<`, `>` or `null`, and none on the last column for the right ones, nor on the last
     * row for the bottom ones). A puzzle with no solution is a valid puzzle.
     *
     * @param puzzle - the puzzle
     * @returns true when the puzzle is valid, or a text that says what is wrong (it never throws)
     */
    #validatePuzzle(puzzle: FutoshikiPuzzle): true | string {
        try {
            const size = validateSize(puzzle.size, this.#minSize, this.#maxSize)

            if (
                puzzle.givens.length !== size ||
                puzzle.inequalities.right.length !== size ||
                puzzle.inequalities.bottom.length !== size
            ) return 'Does not have the correct number of rows.'

            for (let row = 0; row < size; row++) {
                if (puzzle.givens[row].length !== size) return 'Does not have the correct number of cols.'
                if (puzzle.inequalities.right[row].length !== size) return 'Does not have the correct number of cols.'
                if (puzzle.inequalities.bottom[row].length !== size) return 'Does not have the correct number of cols.'
            }

            forEach2D(puzzle.givens, (value) => validateInteger(value, 0, size, 'given value'))


            const bottomInequalities = every2D(puzzle.inequalities.bottom, (inequality, row) => {
                if (inequality === null) return true

                // Means there is a sign (not null) in the last row or column
                if (row === size - 1) return false

                return inequality === '<' || inequality === '>'
            })

            const rightInequalities = every2D(puzzle.inequalities.right, (inequality, _, col) => {
                if (inequality === null) return true

                // Means there is a sign (not null) in the last row or column
                if (col === size - 1) return false

                return inequality === '<' || inequality === '>'
            })

            if (bottomInequalities && rightInequalities) return true

            return 'Some inequalities are incorrect.'
        } catch (e) {
            return e instanceof Error ? e.message : String(e)
        }
    }

    /**
     * Gets the puzzle: the displayed values and the signs. It is a copy: changing it does not change the game.
     *
     * @param withUserValues - true to put the values of the player in the displayed values, as if they were given
     * (used to look for a hint); false by default
     * @returns the puzzle, ready for the solver
     */
    toPuzzle(withUserValues = false): FutoshikiPuzzle {
        return {
            size: this.#size,
            givens: map2D(this.#cells, cell => {
                return withUserValues ? this.getCellValue(cell) : cell.given
            }),
            inequalities: {
                right: map2D(this.#cells, cell => cell.right),
                bottom: map2D(this.#cells, cell => cell.bottom),
            }
        }
    }

    /**
     * Writes the puzzle as a text, in the format read by `parse`: the displayed values and the signs.
     * The values and the notes of the player are never written.
     *
     * @returns 2n-1 lines of 2n-1 characters; `parse(share())` gives back the same puzzle
     * (`parse` pads the lines, so the trailing spaces may be lost on the way)
     */
    share(): string {
        const output: string[] = []
        for (let row = 0; row < this.#size; row++) {

            const evenLine: string[] = [] // values and < >
            const oddLine: string[] = [] // only ^ or v or empty

            for (let col = 0; col < this.#size; col++) {
                const cell = this.#cells[row][col]
                const value = cell.given
                const right = cell.right === null ? ' ' : cell.right
                const bottom = cell.bottom === null
                    ? ' '
                    : cell.bottom === '>' ? 'v' : '^'

                evenLine.push(value === 0 ? '_' : value.toString())
                oddLine.push(bottom)

                // skip the last column
                if (col < this.#size - 1) {
                    evenLine.push(right)
                    oddLine.push(' ')
                }
            }

            output.push(evenLine.join(''))

            // Skip the last line
            if (row < this.#size - 1) output.push(oddLine.join(''))
        }

        return output.join('\n')
    }

    /**
     * Saves the whole state of the game: the puzzle, and the values and the notes of the player.
     * The snapshot is a copy, made of numbers, texts and arrays: it can be written as JSON.
     * The history is not saved.
     *
     * @param id - a name for the snapshot, chosen by the caller; the game does not use it
     * @returns the snapshot
     */
    toSnapshot(id = ""): FutoshikiSnapshot {
        return {
            id,
            puzzle: this.toPuzzle(),
            userValues: createGrid(this.#size, (row, col) => this.#cells[row][col].userValue),
            userCandidates: createGrid(this.#size, (row, col) => this.#cells[row][col].userCandidates)
        }
    }

    /**
     * Replaces the game by a snapshot, as given by `toSnapshot` (and possibly saved as JSON). The history is
     * emptied, the contradictions of the values of the player are computed, and the listeners are told once,
     * with a `grid` event.
     *
     * @param snapshot - the snapshot
     * @returns this game
     * @throws Error if the snapshot is not valid (see `validateSnapshot`); the message tells what is wrong, and
     * the game is not changed
     */
    fromSnapshot(snapshot: FutoshikiSnapshot): this {
        const validated = this.validateSnapshot(snapshot)
        if (validated !== true) throw new Error(validated)

        this.#loadPuzzle(snapshot.puzzle)

        forEach2D(snapshot.userValues, (value, row, col) => {
            this.#cells[row][col].userValue = value
        })
        forEach2D(snapshot.userCandidates, (value, row, col) => {
            this.#cells[row][col].userCandidates = value
        })

        this.validateUserValues()

        this.#emit({type: 'grid', size: this.#size})
        return this
    }

    /**
     * Checks a snapshot, without changing the game: a valid puzzle, user values and notes of the same size, values
     * from 0 to the size, valid masks of notes, and nothing of the player on a displayed value.
     *
     * @param snapshot - the snapshot, for instance read from a JSON text
     * @returns true when the snapshot is valid, or a text that says what is wrong; fields with a wrong content
     * do not make it throw
     */
    validateSnapshot(snapshot: FutoshikiSnapshot): true | string {
        // Validate the puzzle.
        const validated = this.#validatePuzzle(snapshot.puzzle)
        if (validated !== true) return validated

        const size = snapshot.puzzle.size

        // Each user values must be in range 1 - size and as no given value.
        if (!isGridSquare(snapshot.userValues, size)) return `User value is not a grid square of ${size}`
        if (!isGridSquare(snapshot.userCandidates, size)) return `User candidates value is not a grid square of ${size}`


        const validatesValues = every2D(snapshot.puzzle.givens, (given, row, col) => {
            if (given > 0) {
                return snapshot.userCandidates[row][col] === 0 &&
                    snapshot.userValues[row][col] === 0
            }

            if (!bits.validMask(snapshot.userCandidates[row][col], size)) return false

            const userValue = snapshot.userValues[row][col]

            return Number.isSafeInteger(userValue) && userValue >= 0 && userValue <= size
        })

        return validatesValues
            ? true
            : 'A user value or candidate value is over a given value'
    }

    // ---------------------------------------------------------------------------
    // Reading the grid
    // ---------------------------------------------------------------------------

    /**
     * Gets the value of a cell: the displayed value if there is one, else the value of the player.
     *
     * @param cell - the cell
     * @returns the value, or 0 when the cell is empty
     */
    getCellValue(cell: FutoshikiCell): number {
        return cell.given > 0
            ? cell.given
            : cell.userValue
    }

    /**
     * Gets the neighbour of a cell.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param direction - the side of the neighbour
     * @returns the neighbour, or `null` when the cell is on the edge of the grid
     * @throws if the coordinates or the direction are not valid
     */
    getAdjacentCell(row: number, col: number, direction: CellDirection): FutoshikiCell | null {
        this.validateCoordinates(row, col)

        const adjacents = getAdjacentCells(this.#cells, row, col)

        if (direction === 'top') return adjacents.top

        if (direction === 'bottom') return adjacents.bottom

        if (direction === 'left') return adjacents.left

        if (direction === 'right') return adjacents.right

        throw new Error('Direction must be "top", "bottom", "left" or "right".')
    }

    /**
     * Gets the cells of a row, from left to right.
     *
     * @param row - the row
     * @returns a copy of the row (the cells are the ones of the game)
     * @throws if the row is not valid
     */
    getRow(row: number): FutoshikiCell[] {
        validateInteger(row, 0, this.#size - 1, 'row')
        return [...this.#cells[row]]
    }

    /**
     * Gets the cells of a column, from top to bottom.
     *
     * @param col - the column
     * @returns the cells of the column (they are the ones of the game)
     * @throws if the column is not valid
     */
    getColumn(col: number): FutoshikiCell[] {
        validateInteger(col, 0, this.#size - 1, 'col')
        return this.#cells.map(line => line[col])
    }

    /**
     * Gets the sign on one side of a cell, whichever cell stores it: the sign on the left of a cell is
     * stored by its left neighbour, and the sign above it by its upper neighbour.
     * The sign is returned as stored, so `<` always means that the left (or upper) cell is the smaller one.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param direction - the side of the cell
     * @returns `<`, `>`, or `null` when there is no sign
     * @throws if the coordinates are not valid, if the direction is unknown, or if there is no neighbour
     * on that side (`top` on the first row, `left` on the first column)
     */
    getSign(row: number, col: number, direction: CellDirection): FutoshikiInequalityType {
        this.validateCoordinates(row, col)

        if (direction === 'right') return this.#cells[row][col].right
        if (direction === 'bottom') return this.#cells[row][col].bottom

        if (direction === 'top') {
            validateInteger(row, 1, this.#size - 1, 'row')
            return this.#cells[row - 1][col].bottom
        }
        if (direction === 'left') {
            validateInteger(col, 1, this.#size - 1, 'col')
            return this.#cells[row][col - 1].right
        }

        throw new Error('Direction must be "top", "bottom", "left" or "right".')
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
        this.validateCoordinates(row, col)
        return this.#cells[row][col].given > 0
    }

    /**
     * Tells if a cell has a contradiction, whatever its kind.
     *
     * @param cell - the cell
     * @returns true if the last validation (`validateUserValues`) found a contradiction on this cell
     */
    hasContradiction(cell: FutoshikiCell): boolean {
        return cell.contradiction.value
            || cell.contradiction.right
            || cell.contradiction.bottom
            || cell.contradiction.left
            || cell.contradiction.top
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
     * @param value - the value, from 1 to the size of the grid; 0 removes the value
     * @returns this game
     * @throws if the coordinates or the value are not valid
     */
    setGiven(row: number, col: number, value: number): this {
        this.validateCoordinates(row, col)

        // accept 0 to remove the value
        validateInteger(value, 0, this.#size, 'given')

        this.#cells[row][col].given = value

        // Reset the solution grid
        this.#isSolvable = null
        this.#solution = []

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
        this.validateCoordinates(row, col)

        this.#cells[row][col].given = 0

        // Reset the solution grid
        this.#isSolvable = null
        this.#solution = []

        return this
    }

    /**
     * Sets the inequality sign between a cell and its right or bottom neighbour.
     * The sign is always stored on the left or top cell. The solution is forgotten; the history is not
     * changed and no event is emitted.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param sign - `<`, `>`, or `null` to remove the sign
     * @param direction - the neighbour concerned: on the right or below the cell
     * @returns this game
     * @throws if the coordinates or the sign are not valid, or if the neighbour is outside the grid
     */
    setSign(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" | "bottom"): this {
        this.validateCoordinates(row, col)
        if (['<', '>', null].indexOf(sign) === -1) throw new Error('Inequality sign must be "<", ">" or null')

        if (direction !== "right" && direction !== "bottom") throw new Error("Direction must be 'right' or 'bottom'")

        // The constraint is always on the left or top cell.
        if (direction === 'right') {
            if (col + 1 >= this.#size) throw new Error("Cannot add sign at the end of a row")
            this.#cells[row][col].right = sign
        } else {
            if (row + 1 >= this.#size) throw new Error("Cannot add sign at the end of a column")
            this.#cells[row][col].bottom = sign
        }

        // Reset the solution grid
        this.#isSolvable = null
        this.#solution = []

        return this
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
     * @param value - the value, from 1 to the size of the grid; 0 clears the cell
     * @returns this game
     * @throws if the coordinates or the value are not valid, or if the cell is a given of the puzzle
     */
    setUserValue(row: number, col: number, value: number): this {
        this.validateCoordinates(row, col)
        validateInteger(value, 0, this.#size, 'value')

        if (this.#cells[row][col].given > 0) throw new Error('Cannot update a given cell value')

        const prevValue = this.#cells[row][col].userValue

        this.#cells[row][col].userValue = value
        this.#changed([{
            row, col,
            prevValue,
            nextValue: value,
            kind: 'value'
        }])

        return this
    }

    /**
     * Clears the value entered by the player (same as `setUserValue` with 0).
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @returns this game
     * @throws if the coordinates are not valid, or if the cell is a given of the puzzle
     */
    clearUserValue(row: number, col: number): this {
        this.setUserValue(row, col, 0)

        return this
    }

    /**
     * Adds a value to the notes of a cell, or removes it when it is already noted.
     * The move is kept in the history and the listeners are told.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param value - the value to note, from 1 to the size of the grid
     * @returns this game
     * @throws if the coordinates or the value are not valid, or if the cell is a given of the puzzle
     */
    toggleUserCandidate(row: number, col: number, value: number): this {
        this.validateCoordinates(row, col)
        validateInteger(value, 1, this.#size, 'value')

        if (this.#cells[row][col].given > 0) throw new Error('Cannot update a given cell value')

        const prevValue = this.#cells[row][col].userCandidates
        const nextValue = bits.has(prevValue, value)
            ? bits.remove(prevValue, value)
            : bits.add(prevValue, value)

        this.#cells[row][col].userCandidates = nextValue
        this.#changed([{
            row, col,
            prevValue,
            nextValue,
            kind: 'candidate'
        }])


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
        this.validateCoordinates(row, col)

        const candidates: number[] = []
        const mask = this.#cells[row][col].userCandidates

        for (let i = 1; i <= this.#size; i++) {
            if (bits.has(mask, i)) candidates.push(i)
        }

        return candidates
    }

    /**
     * Removes the notes of every cell. It is one move of the history, and one event; nothing happens when there
     * is no note.
     *
     * @returns this game
     */
    clearAllUserCandidates(): this {
        const historyStep: RecordItem[] = []
        forEach2D(this.#cells, (cell, row, col) => {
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

        this.#changed(historyStep)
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
        this.validateCoordinates(row, col)
        const cell = this.#cells[row][col]

        const history: RecordItem = {
            row, col,
            prevValue: cell.userCandidates,
            nextValue: 0,
            kind: 'candidate'
        }

        cell.userCandidates = 0

        this.#changed([history])
        return this
    }

    // ---------------------------------------------------------------------------
    // Validation
    // ---------------------------------------------------------------------------

    /**
     * Checks that a cell is inside the grid.
     *
     * @param row - the row
     * @param col - the column
     * @throws if the row or the column is not an integer between 0 and size - 1
     */
    validateCoordinates(row: number, col: number): void {
        validateInteger(row, 0, this.#size - 1, 'row'
        )
        validateInteger(col, 0, this.#size - 1, 'col')
    }

    /**
     * Validates the values given by the player: the contradictions of every cell are reset, then
     * flagged again (same value in a row or a column, inequality sign not respected).
     * Only the cells that have a value are checked, and the solution is not used: a value can be right for the
     * rules and still be wrong (see `checkUserValues`).
     *
     * The game does not call it by itself, not even after `undo` or `redo`: the interface decides when to show
     * the contradictions.
     *
     * @returns the cells that have a contradiction, row by row
     */
    validateUserValues(): FutoshikiCell[] {
        // 1. Reset all contradiction
        forEach2D(this.#cells, (cell) => {
            // Reset the contradiction controls
            cell.contradiction.value = false
            cell.contradiction.right = false
            cell.contradiction.bottom = false
            cell.contradiction.left = false
            cell.contradiction.top = false
        })

        // 2.a check if the same value is in the column or the row.
        // 2.b check if a right or bottom inequality is correct.
        forEach2D(this.#cells, (cell, row, col) => {
            const reference = this.getCellValue(cell)

            // No value given
            if (reference === 0) return

            // Check the values
            const orthogonals = getOrthogonals(this.#cells, row, col)
            cell.contradiction.value = orthogonals.some(search => this.getCellValue(search) === reference)

            // check the inequalities (right and bottom)
            this.#checkInequality(cell)
        })

        const cells: FutoshikiCell[] = []
        forEach2D(this.#cells, (cell) => {
            if (this.hasContradiction(cell)) {
                cells.push(cell)
            }
        })

        return cells
    }

    /**
     * Checks the signs on the right and below a cell, and flags the contradiction on both cells.
     * Nothing is checked when a cell of the pair has no value.
     *
     * @param cell - the cell holding the signs
     */
    #checkInequality(cell: FutoshikiCell): void {
        const {row, col} = cell

        const adjacents = getAdjacentCells(this.#cells, row, col)

        const value = this.getCellValue(cell)

        // No need to do any inequality check
        if (value === 0
        )
            return

        const bottomValue = adjacents.bottom !== null ? this.getCellValue(adjacents.bottom) : 0
        if (cell.bottom !== null && adjacents.bottom !== null && bottomValue > 0) {
            const contradiction = cell.bottom === '>'
                ? value <= bottomValue
                : value >= bottomValue

            cell.contradiction.bottom = contradiction
            adjacents.bottom.contradiction.top = contradiction
        }

        const rightValue = adjacents.right !== null ? this.getCellValue(adjacents.right) : 0
        if (cell.right !== null && adjacents.right !== null && rightValue > 0) {
            const contradiction = rightValue > 0 && cell.right === '>'
                ? value <= rightValue
                : value >= rightValue

            cell.contradiction.right = contradiction
            adjacents.right.contradiction.left = contradiction
        }
    }

    // ---------------------------------------------------------------------------
    // The solution and the hints
    // ---------------------------------------------------------------------------

    /**
     * Solves the puzzle, with a complete search, and keeps the solution when it is unique.
     * The search runs at every call: use `getSolution` to read the kept answer.
     *
     * @returns true if the puzzle has exactly one solution
     */
    hasUniqueSolution(): boolean {
        const result = solveFutoshiki(this.toPuzzle())

        // Reset the solution grid
        if (result.solution === null || !result.unique) {
            this.#isSolvable = false
            this.#solution = []
            this.#rating = 0
            return false
        }

        this.#isSolvable = true
        this.#solution = result.solution
        this.#rating = result.difficultyRating

        return true
    }

    /**
     * Gets the solution of the puzzle. It is computed on the first call, and kept until the puzzle changes
     * (a given, a sign, or a new grid).
     *
     * @returns a copy of the solution, or `null` when the puzzle has no solution or several
     */
    getSolution(): number[][] | null {
        if (this.#isSolvable === null) this.hasUniqueSolution()
        if (!this.#isSolvable) return null

        return createGrid(this.#size, (row, col) => this.#solution[row][col])
    }

    /**
     * Gets the level of the puzzle, from 0 to 6, as `rateDifficulty` gives it:
     * - 0: the basic logic is enough (singles, inequalities, hidden singles)
     * - 1: the logic needs the subsets
     * - 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses
     *
     * The level is the one of the puzzle (the displayed values and the signs), not of what the player entered.
     * It comes from the same search as the solution: it is computed on the first call, with no limit of guesses
     * (a hard 8x8 or 9x9 puzzle can take a few seconds), and kept until the puzzle changes (a given, a sign, or a
     * new grid). Nothing is changed, and no event is emitted.
     *
     * @returns the level, or `null` when the puzzle has no solution or several
     */
    getDifficulty(): number | null {
        if (this.#isSolvable === null) this.hasUniqueSolution()
        if (!this.#isSolvable) return null

        return this.#rating
    }

    /**
     * Tells if the grid is solved: every cell holds the value of the solution, displayed or entered by the player.
     * The solution is computed when it is not known yet.
     *
     * @returns true if every cell is right; false while a cell is empty or wrong, and when the puzzle has no unique solution
     */
    isSolved(): boolean {
        // The solution must already be computed.
        if (this.#isSolvable === null) this.hasUniqueSolution()

        if (!this.#isSolvable) return false

        return every2D(this.#cells, (value, row, col) => this.getCellValue(value) === this.#solution[row][col])
    }

    /**
     * Looks for the values of the player that are not the ones of the solution. It is not the same as
     * `validateUserValues`: a wrong value is found even when it breaks no rule yet. The empty cells and the
     * displayed values are never reported.
     *
     * @returns the cells with a wrong value, row by row; an empty list when all the values are right; `null` when
     * the puzzle has no unique solution, so nothing can be checked
     */
    checkUserValues(): FutoshikiCell[] | null {
        if (this.#isSolvable === null) this.hasUniqueSolution()

        if (!this.#isSolvable) return null

        const arr: FutoshikiCell[] = []
        forEach2D(this.#cells,
            (cell, row, col) => {
                const userValue = this.getCellValue(cell)
                if (userValue !== 0 && userValue !== this.#solution[row][col]) arr.push(cell)
            })

        return arr
    }

    /**
     * Gives a hint, without changing the game. The hint is, in this order:
     * - the first wrong value of the player (`kind` is `wrong`), with the right value;
     * - else the next cell that the logic finds, without any guess (`kind` is the technique: `single`,
     * `inequality`, `hidden single` or `subset`). The logic starts from the displayed values and from the values
     * of the player (they are right, as the wrong ones are reported first), so a right guess of the player lets
     * it go further. It is a cell that is still empty, and the same one as long as the player does not fill it.
     *
     * @returns the hint, or `null` when there is nothing to say: no unique solution, grid complete, or logic stuck
     * with the values already written (the next value needs a guess)
     */
    hint(): HintType | null {
        if (this.#isSolvable === null) this.hasUniqueSolution()
        if (!this.#isSolvable) return null

        // Find a wrong cell
        const cells = this.checkUserValues()
        if (cells !== null && cells.length > 0) {
            const {row, col} = cells[0]
            return {
                row,
                col,
                kind: 'wrong',
                value: this.#solution[row][col]
            }
        }

        // Next deductions
        const deductions = solveFutoshiki(this.toPuzzle(true), {trackDeductions: true}).deductions

        for (const {row, col, value, technique: kind} of deductions) {
            if (this.getCellValue(this.#cells[row][col]) === 0) {
                return {
                    row, col, kind, value
                }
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
            historyStep.forEach(item => {
                const {row, col, prevValue, kind} = item
                if (kind === 'value') {
                    this.#cells[row][col].userValue = prevValue
                } else if (kind === 'candidate') {
                    this.#cells[row][col].userCandidates = prevValue
                }
            })

            this.#historyId++

            // Reverse prevValue and nextValue for undo
            historySteps.push(...historyStep.map(item => {
                const {row, col, prevValue, kind, nextValue} = item
                return {
                    row, col, kind, prevValue: nextValue, nextValue: prevValue
                }
            }))
        }

        this.#emit({type: 'user', changes: historySteps, source: 'undo'})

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

            historyStep.forEach(item => {
                const {row, col, nextValue, kind} = item
                if (kind === 'value') {
                    this.#cells[row][col].userValue = nextValue
                } else if (kind === 'candidate') {
                    this.#cells[row][col].userCandidates = nextValue
                }

            })

            historySteps.push(...historyStep)
        }

        this.#emit({type: 'user', changes: historySteps, source: 'redo'})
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
     * Adds a move to the history. The moves that were cancelled (and could be redone) are dropped, and the
     * oldest moves are dropped when the history is too long.
     *
     * @param item - the changes of the move
     */
    #record(item: RecordItem[]): void {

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
     * `clearGiven`, `setSign`) tells nothing.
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
     * Keeps the move of the player in the history, then tells the listeners. Changes that change nothing
     * (the same value again) are ignored, and so is a move where nothing changes.
     *
     * @param item - the changes of the move, already done
     */
    #changed(item: RecordItem[]) {
        const cleanedRecords = item.filter(r => r.prevValue !== r.nextValue)
        if (cleanedRecords.length === 0) return

        this.#record(cleanedRecords)
        this.#emit({type: 'user', changes: cleanedRecords, source: 'edit'})
    }

    /**
     * Gives an event to every listener. Nothing is done without listener. The changes of a `user` event are
     * merged (see `#mergeChanges`) and frozen, once for all the listeners, and an event without any net change
     * is not sent. A listener that throws is reported and does not stop the others.
     *
     * @param event - the event
     */
    #emit(event: PuzzleEvent) {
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
     * Gives the net effect of changes that are listed in the order they were made: one entry per cell and
     * per kind, from the first value to the last one. The cells that end with their first value are dropped.
     * The entries are new objects: the ones of the history are not touched.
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
