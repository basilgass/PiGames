import type {
	FutoshikiCell,
	FutoshikiConfig,
	FutoshikiDeductionTechnique,
	FutoshikiInequalityType,
	FutoshikiPuzzle,
	FutoshikiSpec,
} from "./futoshiki.types"
import {generateFutoshiki} from "./futoshiki.generator"
import {solveFutoshiki} from "./futoshiki.solver"
import {GameFacade} from "../../core/game.facade"
import type {CellDirection, GridSize} from "../../core/types/game.types"
import {validateCoordinates, validateInteger} from "../../helpers/validate"
import type {SolverResult} from "../../core/types/solver.types"
import {createGrid, forEach2D, getAdjacentCells, getOrthogonals, isGridSquare, map2D} from "../../helpers/grid"

/**
 * A Futoshiki game: a grid of cells, with displayed values (givens), inequality signs
 * between neighbour cells, and the values and the notes entered by the player.
 *
 * Rows and columns start at 0. The grid is a square: it has from 3 to 9 rows, and as many columns (`generate` and
 * `emptyGrid` take the size as a number, or as `{rows, cols}` with equal sides; any other grid is refused).
 *
 * A new game is empty (0 rows and 0 columns): fill it with `generate`, `parse`, `fromPuzzle`, `fromSnapshot` or `emptyGrid`.
 * The solution is computed on demand and forgotten as soon as the puzzle changes.
 *
 * The game keeps a history of the player's moves (`undo`, `redo`) and tells its changes to the listeners given
 * to `onChange`. It never draws anything: an interface reads `grid`, and reads it again when it is told so.
 *
 * `grid` is the array that the game works on, not a copy. When the whole game is replaced (`emptyGrid`,
 * `generate`, `parse`, `fromPuzzle`, `fromSnapshot`), the array is a new one: read `grid` again after the
 * `grid` event of `onChange`.
 */
export class Futoshiki extends GameFacade<FutoshikiSpec> {

	/** The smallest number of rows, and of columns, of a grid. */
	protected override _minSize = 3
	/** The greatest number of rows, and of columns, of a grid. */
	protected override _maxSize = 9

	// ---------------------------------------------------------------------------
	// Reading the grid
	// ---------------------------------------------------------------------------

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
		validateCoordinates(this._size, row, col)

		if (direction === 'right') return this._cells[row][col].right
		if (direction === 'bottom') return this._cells[row][col].bottom

		if (direction === 'top') {
			validateInteger(row, 1, this._size.rows - 1, 'row')
			return this._cells[row - 1][col].bottom
		}
		if (direction === 'left') {
			validateInteger(col, 1, this._size.cols - 1, 'col')
			return this._cells[row][col - 1].right
		}

		throw new Error('Direction must be "top", "bottom", "left" or "right".')
	}

	// ---------------------------------------------------------------------------
	// Editing the puzzle
	// ---------------------------------------------------------------------------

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
		validateCoordinates(this._size, row, col)
		if (['<', '>', null].indexOf(sign) === -1) throw new Error('Inequality sign must be "<", ">" or null')

		if (direction !== "right" && direction !== "bottom") throw new Error("Direction must be 'right' or 'bottom'")

		// The constraint is always on the left or top cell.
		if (direction === 'right') {
			if (col + 1 >= this._size.rows) throw new Error("Cannot add sign at the end of a row")
			this._cells[row][col].right = sign
		} else {
			if (row + 1 >= this._size.cols) throw new Error("Cannot add sign at the end of a column")
			this._cells[row][col].bottom = sign
		}

		// Reset the solution grid
		this._isSolvable = null
		this._solution = []
		this._rating = null

		return this
	}

	// ---------------------------------------------------------------------------
	// Validation
	// ---------------------------------------------------------------------------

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
		forEach2D(this._cells, (cell) => {
			// Reset the contradiction controls
			cell.contradiction.value = false
			cell.contradiction.right = false
			cell.contradiction.bottom = false
			cell.contradiction.left = false
			cell.contradiction.top = false
		})

		// 2.a check if the same value is in the column or the row.
		// 2.b check if a right or bottom inequality is correct.
		forEach2D(this._cells, (cell, row, col) => {
			const reference = this.getCellValue(cell)

			// No value given
			if (reference === null) return

			// Check the values
			const orthogonals = getOrthogonals(this._cells, row, col)
			cell.contradiction.value = orthogonals.some(search => this.getCellValue(search) === reference)

			// check the inequalities (right and bottom)
			this.#checkInequality(cell)
		})

		const cells: FutoshikiCell[] = []
		forEach2D(this._cells, (cell) => {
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

		const adjacents = getAdjacentCells(this._cells, row, col)

		const value = this.getCellValue(cell)

		// No need to do any inequality check
		if (value === null) return

		const bottomValue = adjacents.bottom !== null ? this.getCellValue(adjacents.bottom) : null
		if (cell.bottom !== null && adjacents.bottom !== null && bottomValue !== null) {
			const contradiction = cell.bottom === '>'
				? value <= bottomValue
				: value >= bottomValue

			cell.contradiction.bottom = contradiction
			adjacents.bottom.contradiction.top = contradiction
		}

		const rightValue = adjacents.right !== null ? this.getCellValue(adjacents.right) : null
		if (cell.right !== null && adjacents.right !== null && rightValue !== null) {
			const contradiction = cell.right === '>'
				? value <= rightValue
				: value >= rightValue

			cell.contradiction.right = contradiction
			adjacents.right.contradiction.left = contradiction
		}
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): the cells and the data
	// ---------------------------------------------------------------------------

	/** Hook: an empty cell, with no sign and no contradiction. */
	protected override _createCell(row: number, col: number): FutoshikiCell {
		return {
			row, col, given: null,
			userValue: null,
			userCandidates: 0,
			right: null,
			bottom: null,
			contradiction: {
				value: false,
				right: false,
				bottom: false,
				left: false,
				top: false
			}
		}
	}

	/**
	 * Hook: a value of Futoshiki is an integer from 1 to the number of rows of the grid. The cell does not matter. The
	 * grid is the one of `puzzle` when a puzzle is checked, and the one of the game otherwise.
	 *
	 * @param value - the value, an integer
	 * @param _row - the row of the cell (not used)
	 * @param _col - the column of the cell (not used)
	 * @param puzzle - the puzzle that is being checked, if any
	 * @returns true when the value is from 1 to the number of rows
	 */
	protected override _validatePuzzleValue(value: number, _row: number, _col: number, puzzle?: FutoshikiPuzzle): boolean {
		const size = puzzle?.rows ?? this.rows
		return value >= 1 && value <= size
	}

	/**
	 * Hook: the grid must be a square, on top of the range of the sizes: a Latin square has as many columns as rows.
	 *
	 * @param size - a number, or the rows and the columns
	 * @returns the size, as rows and columns
	 * @throws RangeError if a side is out of range (3 to 9), or if the rows and the columns differ
	 */
	protected override _validateSize(size: number | GridSize): GridSize {
		const validated = super._validateSize(size)

		if (validated.rows !== validated.cols) throw new RangeError("Futoshiki needs a square grid")

		return validated
	}

	/**
	 * Hook: checks what the facade does not check: the signs are there, the two arrays of signs are squares of the
	 * size of the puzzle, and every sign is `<`, `>` or `null` (with none on the last column for the right ones,
	 * nor on the last row for the bottom ones). The displayed values are checked by the facade. A puzzle with no
	 * solution is a valid puzzle.
	 *
	 * @param puzzle - the puzzle
	 * @throws Error if the puzzle is not valid; the message says what is wrong
	 */
	protected override _validateExtraPuzzle(puzzle: FutoshikiPuzzle) {
		const size = puzzle.rows

		if (!puzzle.inequalities?.right || !puzzle.inequalities?.bottom)
			throw new Error('Puzzle inequalities are missing')

		if (!isGridSquare(puzzle.inequalities.right, size)) throw new Error('Puzzle right inequalities must be a square grid')
		if (!isGridSquare(puzzle.inequalities.bottom, size)) throw new Error('Puzzle bottom inequalities must be a square grid')

		forEach2D(puzzle.inequalities.bottom, (inequality, row) => {
			if (inequality === null) return

			// Means there is a sign (not null) in the last row or column
			if (row === size - 1) throw new Error('No inequalities in the last row')

			if (inequality !== '<' && inequality !== '>') {
				throw new Error('Some (bottom) inequalities are incorrect')
			}
		})

		forEach2D(puzzle.inequalities.right, (inequality, _, col) => {
			if (inequality === null) return

			// Means there is a sign (not null) in the last row or column
			if (col === size - 1) throw new Error('No inequalities in the last column')

			if (inequality !== '<' && inequality !== '>') {
				throw new Error('Some (right) inequalities are incorrect')
			}
		})
	}

	/** Hook: the signs of the puzzle, with the signs on the right and below every cell. */
	protected override _extraPuzzle(): {
		inequalities: { right: FutoshikiInequalityType[][], bottom: FutoshikiInequalityType[][] }
	} {
		return {
			inequalities: {
				right: map2D(this._cells, cell => cell.right),
				bottom: map2D(this._cells, cell => cell.bottom),
			}
		}
	}

	/** Hook: writes the signs of the puzzle in the cells. */
	protected override _loadExtraPuzzle(puzzle: FutoshikiSpec["puzzle"]) {
		forEach2D(this._cells, (cell, row, col) => {
			cell.right = puzzle.inequalities.right[row][col]
			cell.bottom = puzzle.inequalities.bottom[row][col]
		})
	}

	/**
	 * Hook: checks the options of Futoshiki (`subsets`, `clueWeight`) and gives them with their default values.
	 *
	 * @param config - the options given by the caller
	 * @returns the options of the game, complete
	 * @throws Error if `subsets` is not a boolean, or if a weight is not a finite number above 0
	 */
	protected override _validateExtraConfig(config: Partial<FutoshikiConfig>): Partial<FutoshikiConfig> {
		const cfg: Partial<FutoshikiConfig> = {
			subsets: true,
		}

		if (config.subsets !== undefined) {
			if (typeof config.subsets === 'boolean') cfg.subsets = config.subsets
			else throw new Error('config.subsets must be a boolean')
		}

		const clueWeight = {values: 3, signs: 1}
		if (config.clueWeight) {
			if (config.clueWeight.values !== undefined) {
				if (Number.isFinite(config.clueWeight.values) && config.clueWeight.values > 0) clueWeight.values = config.clueWeight.values
				else throw new Error(`The weight ( ${config.clueWeight.values} ) is not valid`)
			}

			if (config.clueWeight.signs !== undefined) {
				if (Number.isFinite(config.clueWeight.signs) && config.clueWeight.signs > 0) clueWeight.signs = config.clueWeight.signs
				else throw new Error(`The weight ( ${config.clueWeight.signs} ) is not valid`)
			}
		}
		return {...cfg, clueWeight}
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): text, solver and generator
	// ---------------------------------------------------------------------------

	/**
	 * Hook: reads the text of `parse` (see the format in the documentation of the game) and builds the puzzle. The game is
	 * not changed.
	 *
	 * @param text - the text, 2n-1 lines of 2n-1 characters
	 * @returns the puzzle
	 * @throws Error if the text is not valid; the message gives the line and the column (starting at 1), and `cause` the
	 * original error
	 */
	protected override _parseText(text: string): FutoshikiPuzzle {

		const lines = text.split(/\r?\n/)

		const lineCount = lines.length

		if (lineCount % 2 === 0) throw new Error("There must be an odd number of lines.")

		lines.forEach((line, i) => {
			if (line.length > lineCount) throw new Error(`Line ${i + 1} must have at most ${lineCount} characters.`)
		})

		const parsedGrid = lines.map(line => line.padEnd(lineCount).split(''))
		const size = (parsedGrid.length + 1) / 2

		// intersections must be empty.
		forEach2D(parsedGrid, (value, row, col) => {
			if (row % 2 === 1 && col % 2 === 1 && value !== ' ') {
				throw new Error(`Line ${row + 1}, column ${col + 1} : No sign at intersection`, {cause: new Error('No sign at intersection')})
			}
		})

		const toValue = (value: string): number | null => {
			// No value given => it means the puzzle does not contain this information
			if (value === undefined) return null

			// Empty value
			if (value === '_' || value === ' ') return null

			// Numeric value
			return validateInteger(+value, 1, size, 'given')
		}

		function toSign(value: string, direction: 'right' | 'bottom'): FutoshikiInequalityType {
			if (value === undefined || value === ' ') return null

			if (direction === 'bottom') {
				if (value === '^') return '<'
				if (value === 'v') return '>'

				throw new Error("Inequality sign must be '^', 'v' or ' ' (empty space)")
			}

			if (value === '>' || value === '<') return value

			throw new Error("Inequality sign must be '<', '>' or ' ' (empty space)")
		}

		const at = <T>(row: number, col: number, read: () => T): T => {
			try {
				return read()
			} catch (e) {
				const reason = e instanceof Error ? e.message : String(e)
				throw new Error(`Line ${row}, column ${col} : ${reason}`, {cause: e})
			}
		}

		const gSize = {rows: size, cols: size}
		const givens: (number | null)[][] = createGrid(gSize, (row, col) =>
			at(row * 2 + 1, col * 2 + 1, () => toValue(parsedGrid[row * 2][col * 2])
			))
		const bottom: FutoshikiInequalityType[][] = createGrid(gSize, (row, col) =>
			at(row * 2 + 2, col * 2 + 1, () => toSign(parsedGrid[row * 2 + 1]?.[col * 2], 'bottom')
			))
		const right: FutoshikiInequalityType[][] = createGrid(gSize, (row, col) =>
			at(row * 2 + 1, col * 2 + 2, () => toSign(parsedGrid[row * 2]?.[col * 2 + 1], 'right')
			))

		return {rows: size, cols: size, givens, inequalities: {right, bottom}}
	}

	/**
	 * Writes the puzzle as a text, in the format read by `parse`: the displayed values and the signs.
	 * The values and the notes of the player are never written.
	 *
	 * @returns 2n-1 lines of 2n-1 characters; `parse(share())` gives back the same puzzle
	 * (`parse` pads the lines, so the trailing spaces may be lost on the way)
	 */
	protected override _toShare(): string {
		const output: string[] = []
		for (let row = 0; row < this._size.rows; row++) {
			const evenLine: string[] = [] // values and < >
			const oddLine: string[] = [] // only ^ or v or empty

			for (let col = 0; col < this._size.cols; col++) {
				const cell = this._cells[row][col]
				const value = cell.given
				const right = cell.right === null ? ' ' : cell.right
				const bottom = cell.bottom === null
					? ' '
					: cell.bottom === '>' ? 'v' : '^'

				evenLine.push(value === null ? '_' : value.toString())
				oddLine.push(bottom)

				// skip the last column
				if (col < this._size.cols - 1) {
					evenLine.push(right)
					oddLine.push(' ')
				}
			}

			output.push(evenLine.join(''))

			// Skip the last line
			if (row < this._size.rows - 1) output.push(oddLine.join(''))
		}

		return output.join('\n')
	}

	/** Hook: the solver of Futoshiki. */
	protected override _solveGame(puzzle: FutoshikiPuzzle, config: Partial<FutoshikiConfig>): SolverResult<FutoshikiDeductionTechnique> {
		return solveFutoshiki(puzzle, config)
	}

	/** Hook: the generator of Futoshiki. */
	protected override _generatePuzzle(config: FutoshikiConfig): FutoshikiPuzzle {
		return generateFutoshiki(this._size.rows, config)
	}
}
