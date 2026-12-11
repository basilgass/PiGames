import type {TakuzuCell, TakuzuConfig, TakuzuDeductionTechnique, TakuzuPuzzle, TakuzuSpec} from "./Takuzu.types"
import {forEach2D, getNeighbours, map2D} from "../grid"
import {generatorTakuzuPuzzle} from "./Takuzu.generator"
import {solveTakuzu} from "./Takuzu.solver"
import {GameFacade} from "../pigame.facade"
import type {SolverResult} from "../types/solver.types"

export class Takuzu extends GameFacade<TakuzuSpec> {
	_minSize = 4
	_maxSize = 20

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
		for (let i = 0; i < this._size; i++) {

			// Check the rows
			const rows0 = this._cells[i].filter(cell => this.getCellValue(cell) === 0)
			if (rows0.length > this._size / 2) {
				rows0.forEach(cell => cell.contradiction.value = true)
			}

			const rows1 = this._cells[i].filter(cell => this.getCellValue(cell) === 1)
			if (rows1.length > this._size / 2) {
				rows1.forEach(cell => cell.contradiction.value = true)
			}

			// check the cols
			const cols0 = this._cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 0)
			if (cols0.length > this._size / 2) {
				cols0.forEach(cell => cell.contradiction.value = true)
			}

			const cols1 = this._cells.map(line => line[i]).filter(cell => this.getCellValue(cell) === 1)
			if (cols1.length > this._size / 2) {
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
		for (let row = 0; row < this._size; row++) {
			for (let nextRow = row + 1; nextRow < this._size; nextRow++) {
				const row1 = rowString(row)
				const row2 = rowString(nextRow)
				if (row1.length === this._size && row1 === row2) {
					// The two rows has contradictions -> mark them all.
					this._cells[row].forEach(cell => cell.contradiction.value = true)
					this._cells[nextRow].forEach(cell => cell.contradiction.value = true)
				}
			}
		}

		// Two cols must not be the same.
		for (let col = 0; col < this._size; col++) {
			for (let nextCol = col + 1; nextCol < this._size; nextCol++) {
				const col1 = colString(col)
				const col2 = colString(nextCol)
				if (col1.length === this._size && col1 === col2) {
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

	protected override _solveGame(puzzle: TakuzuPuzzle, config: Partial<TakuzuConfig>): SolverResult<TakuzuDeductionTechnique> {
		return solveTakuzu(puzzle, config)
	}

	protected override _generatePuzzle(config: TakuzuConfig): TakuzuPuzzle {
		return generatorTakuzuPuzzle(this, config)
	}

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

			throw new Error(`( ${row} ; ${col} ) : A value is either 0 or 1 or 'x' or 'o' or 'O' or ' ' or '_'`)
		})

		return {size, givens: validatedGrid}
	}

	protected override _validatePuzzleValue(value: number): boolean {
		return value === 0 || value === 1
	}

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

	protected override _validateSize(size: number): number {
		const validatedSize = super._validateSize(size)
		if (size % 2 !== 0) throw new RangeError('Puzzle size must be even')
		return validatedSize
	}

}