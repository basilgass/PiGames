import type {TakuzuCell, TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle, TakuzuSpec} from "./takuzu.types"
import {generateTakuzu} from "./takuzu.generator"
import {solveTakuzu} from "./takuzu.solver"
import {GameFacade} from "../../core/game.facade"
import {forEach2D, getNeighbours, map2D} from "../../helpers/grid"
import type {SolverResult} from "../../core/types/solver.types"
import type {GridSize} from "../../core/types/game.types"

/**
 * A Takuzu game (binary puzzle): a grid of 0 and 1 where every row and every column holds as many 0 as 1, no three equal
 * values follow each other, and no two rows (nor two columns) are the same.
 *
 * The grid is a square, with an even number of rows from 4 to 20 and as many columns, and rows and columns start at 0.
 * The size is given as a number, or as `{rows, cols}` with equal sides. The values are 0 and 1, and
 * `null` is an empty cell. The notes of a cell are a mask of the values 0 and 1.
 *
 * The state, the history, the events, the snapshots, the validation, the hints and the notes come from `GameFacade`: see
 * the documentation of `Futoshiki`, which works the same way. This class adds the rules of Takuzu.
 */
export class Takuzu extends GameFacade<TakuzuSpec> {

	/** The smallest number of rows, and of columns, of a grid. */
	protected override _minSize = 4
	/** The greatest number of rows, and of columns, of a grid. */
	protected override _maxSize = 20

	// ---------------------------------------------------------------------------
	// Validation
	// ---------------------------------------------------------------------------

	/**
	 * Validates the values given by the player: the contradictions of every cell are reset, then flagged again when a
	 * rule is broken: three equal values in a row, more than half of a value in a row or a column, or two identical rows
	 * (or columns). Only the cells that have a value are checked, and the solution is not used.
	 *
	 * @returns the cells that have a contradiction, row by row
	 */
	validateUserValues(): TakuzuCell[] {
		// Rules to check
		// count of 0 or 1 < this._size/2
		// not three same neighbour
		// not two lines the same (takuzue.solver.ts, #toResolved()
		forEach2D(this._cells, cell => cell.contradiction.value = false)

		// Check for neigbours
		forEach2D(this._cells, (cell, row, col) => {
			const ref = this.getCellValue(cell)
			if (ref === null) return

			const rights = getNeighbours(this._cells, row, col, 'right')
			if (rights.length >= 2) {
				const right1 = this.getCellValue(rights[0])
				const right2 = this.getCellValue(rights[1])

				if (right1 !== null && right2 !== null && ref === right1 && ref === right2) {
					this._cells[row][col].contradiction.value = true
					rights[0].contradiction.value = true
					rights[1].contradiction.value = true
				}
			}

			const bottoms = getNeighbours(this._cells, row, col, 'bottom')
			if (bottoms.length >= 2) {
				const bottom1 = this.getCellValue(bottoms[0])
				const bottom2 = this.getCellValue(bottoms[1])

				if (bottom1 !== null && bottom2 !== null && ref === bottom1 && ref === bottom2) {
					this._cells[row][col].contradiction.value = true
					bottoms[0].contradiction.value = true
					bottoms[1].contradiction.value = true
				}
			}
		})

		// check the counting
		for (let i = 0; i < this._size.rows; i++) {

			// Check the rows
			const rows0 = this._cells[i].filter(cell => this.getCellValue(cell) === 0)
			if (rows0.length > this.rows / 2) {
				rows0.forEach(cell => cell.contradiction.value = true)
			}

			const rows1 = this._cells[i].filter(cell => this.getCellValue(cell) === 1)
			if (rows1.length > this.rows / 2) {
				rows1.forEach(cell => cell.contradiction.value = true)
			}

			// check the cols
			const cols0 = this._cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 0)
			if (cols0.length > this.cols / 2) {
				cols0.forEach(cell => cell.contradiction.value = true)
			}

			const cols1 = this._cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 1)
			if (cols1.length > this.cols / 2) {
				cols1.forEach(cell => cell.contradiction.value = true)
			}

		}

		// COPY PASTE FROM takuzu.solver.ts
		// Two rows must not be the same.
		const rowString = (row: number) => {
			return this._cells[row].map(cell => this.getCellValue(cell)).join('')
		}
		const colString = (col: number) => {
			return this._cells.map(line => this.getCellValue(line[col])).join('')
		}
		for (let row = 0; row < this.rows; row++) {
			for (let nextRow = row + 1; nextRow < this.rows; nextRow++) {
				const row1 = rowString(row)
				const row2 = rowString(nextRow)
				if (row1.length === this.rows && row1 === row2) {
					// The two rows has contradictions -> mark them all.
					this._cells[row].forEach(cell => cell.contradiction.value = true)
					this._cells[nextRow].forEach(cell => cell.contradiction.value = true)
				}
			}
		}

		// Two cols must not be the same.
		for (let col = 0; col < this.cols; col++) {
			for (let nextCol = col + 1; nextCol < this.cols; nextCol++) {
				const col1 = colString(col)
				const col2 = colString(nextCol)
				if (col1.length === this.cols && col1 === col2) {
					// The two cols has contradictions -> mark them all.
					this._cells.forEach(line => {
						line[col].contradiction.value = true
						line[nextCol].contradiction.value = true
					})
				}
			}
		}

		// Collect the cells.
		const cells: TakuzuCell[] = []
		forEach2D(this._cells, (cell) => {
			if (this.hasContradiction(cell)) {
				cells.push(cell)
			}
		})

		return cells
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): the cells and the data
	// ---------------------------------------------------------------------------

	/** Hook: an empty cell, with a single kind of contradiction. */
	protected override _createCell(row: number, col: number): TakuzuCell {
		return {
			row, col, given: null,
			userValue: null,
			userCandidates: 0,
			contradiction: {
				value: false,
			}
		}
	}

	/**
	 * Hook: the grid must be a square with an even number of rows, on top of the range of the sizes: there are as many
	 * 0 as 1 in a row, so a row has an even number of cells.
	 *
	 * @param size - a number, or the rows and the columns
	 * @returns the size, as rows and columns
	 * @throws RangeError if a side is out of range (4 to 20), if the rows and the columns differ, or if the size is odd
	 */
	protected override _validateSize(size: number | GridSize): GridSize {
		const validated = super._validateSize(size)

		if (validated.rows !== validated.cols) throw new RangeError("Takuzu needs a square grid")

		if (validated.rows % 2 !== 0) throw new RangeError('Puzzle size must be even')

		return validated
	}

	/** Hook: a value of Takuzu is 0 or 1, in any cell. */
	protected override _validatePuzzleValue(value: number): boolean {
		return value === 0 || value === 1
	}

	/**
	 * Hook: checks the option of Takuzu (`bigHoles`) and gives it with its default value.
	 *
	 * @param config - the options given by the caller
	 * @returns the options of the game, complete
	 * @throws Error if `bigHoles` is not a boolean
	 */
	protected override _validateExtraConfig(config: Partial<TakuzuConfig>): Partial<TakuzuConfig> {
		let cfg: Partial<TakuzuConfig> = {
			bigHoles: true
		}

		if (config.bigHoles !== undefined) {
			if (typeof config.bigHoles === 'boolean') cfg.bigHoles = config.bigHoles
			else throw new Error('config.bigHoles must be a boolean')
		}

		return cfg
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): text, solver and generator
	// ---------------------------------------------------------------------------

	/**
	 * Hook: reads the text of `parse`: one line for each row, one character for each cell. `0`, `o` or `O` is a 0, `1`, `x` or `X`
	 * is a 1, `_` or a space is an empty cell. The game is not changed.
	 *
	 * @param text - the text: an even number of lines, each one of at most as many characters as there are lines
	 * @returns the puzzle
	 * @throws Error if the text is not valid (an odd number of lines, a line that is too long, or a character that is not a
	 * value); for a character, the message gives its row and its column, starting at 0
	 */
	protected override _parseText(text: string): TakuzuPuzzle {
		const lines = text.split(/\r?\n/)

		const lineCount = lines.length

		if (lineCount % 2 === 1) throw new Error("There must be an even number of lines.")

		lines.forEach((line, i) => {
			if (line.length > lineCount) throw new Error(`Line ${i + 1} must have at most ${lineCount} characters.`)
		})

		const grid = lines.map(line => line.padEnd(lineCount).split(''))
		const size = grid.length

		const validatedGrid = map2D(grid, (value, row, col) => {
			if (value === '0' || value === 'o' || value === 'O') return 0
			if (value === '1' || value === 'x' || value === 'X') return 1
			if (value === '_' || value === ' ') return null

			throw new Error(`Line ${row + 1}, column ${col + 1} : A value is either 0 or 1 or 'x' or 'o' or 'O' or ' ' or '_'`)
		})

		return {rows: size, cols: size, givens: validatedGrid}
	}

	/** Hook: the solver of Takuzu. */
	protected override _solveGame(puzzle: TakuzuPuzzle, config: Partial<TakuzuConfig>): SolverResult<TakuzuDeductionTechnique> {
		return solveTakuzu(puzzle, config)
	}

	/** Hook: the generator of Takuzu. */
	protected override _generatePuzzle(config: TakuzuConfig): TakuzuPuzzle {
		return generateTakuzu(this.rows, config)
	}
}