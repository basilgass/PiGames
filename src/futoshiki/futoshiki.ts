import type {
    CellDirection,
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiInequalityType,
    FutoshikiPuzzle
} from "./futoshiki.types"
import {fillGrid} from "../fillGrid"
import {createGrid, forEach2D, getAdjacentCells, getOrthogonals, map2D} from "../grid"
import {validateInteger, validateSize} from "../validate"
import {generateFutoshikiPuzzle} from "./futoshiki.generator"

export class Futoshiki {
    #size = 0
    #cells: FutoshikiCell[][] = []

    constructor(size?: number, config?: Partial<FutoshikiConfig>) {
        if (size !== undefined) this.generate(size, config)
    }

    get grid(): FutoshikiCell[][] {
        return this.#cells
    }

    isGiven(row: number, col: number): boolean {
        return this.#cells[row][col].given > 0
    }

    validateCoordinates(row: number, col: number): void {
        validateInteger(row, 0, this.#size - 1, 'row')
        validateInteger(col, 0, this.#size - 1, 'col')
    }

    getAdjacentCell(row: number, col: number, direction: CellDirection): FutoshikiCell | null {
        this.validateCoordinates(row, col)

        const adjacents = getAdjacentCells(this.#cells, row, col)

        if (direction === 'top') return adjacents.top

        if (direction === 'bottom') return adjacents.bottom

        if (direction === 'left') return adjacents.left

        if (direction === 'right') return adjacents.right

        throw new Error('Direction must be "top", "bottom", "left" or "right".')
    }

    getColumn(col: number): FutoshikiCell[] {
        validateInteger(col, 0, this.#size - 1, 'col')
        return this.#cells.map(line => line[col])
    }

    getRow(row: number): FutoshikiCell[] {
        validateInteger(row, 0, this.#size - 1, 'row')
        return [...this.#cells[row]]
    }

    generate(size: number, config?: Partial<FutoshikiConfig>): this {
        this.#size = validateSize(size, 3, 9)

        this.#cells = createGrid<FutoshikiCell>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col, 0)
        )

        generateFutoshikiPuzzle(this, config)

        return this
    }

    emptyGrid(size: number): this {
        this.#size = validateSize(size, 1, 9)
        this.#cells = createGrid<FutoshikiCell>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col)
        )

        return this
    }

    clearGiven(row: number, col: number): this {
        this.validateCoordinates(row, col)

        this.#cells[row][col].given = 0
        return this
    }

    setGiven(row: number, col: number, value: number): this {
        this.validateCoordinates(row, col)

        // accept 0 to remove the value
        validateInteger(value, 0, this.#size, 'given')

        this.#cells[row][col].given = value
        return this
    }

    setConstraint(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" | "bottom"): this {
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

        return this
    }

    /**
     * Fill the grid with random number, from 1 to this.#size
     * Not two same number in the same row or the same column.
     * @private
     */
    #fillGrid(): void {
        const grid = fillGrid(this.#size)

        this.#cells = createGrid<FutoshikiCell>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col, grid[row][col])
        )

        forEach2D(this.#cells, (cell) => {
            cell.bottom = this.#inequalityWith(cell, "bottom")
            cell.right = this.#inequalityWith(cell, "right")
        })
    }

    #createCell(row: number, col: number, value = 0, given = 0): FutoshikiCell {
        this.validateCoordinates(row, col)
        return {
            row, col,
            value: value,
            given: given,
            candidate: 0,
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

    #inequalityWith(reference: FutoshikiCell, direction: CellDirection): FutoshikiInequalityType {
        const adjacent = this.getAdjacentCell(reference.row, reference.col, direction)

        if (adjacent === null) return null

        return reference.value > adjacent.value ? ">" : "<"
    }

    get size(): number {
        return this.#size
    }

    /**
     * value is a string of 2n-1 lines of 2n-1 caracters.
     * @param value
     */
    parse(value: string): this {

        const lines = value.split(/\r?\n/)

        const dim = lines.length

        if (dim % 2 === 0) throw new Error("There must be an odd number of lines.")

        lines.forEach((line, i) => {
            if (line.length > dim) throw new Error(`Line ${i + 1} must have at most ${dim} caracters.`)
        })

        const grid = lines.map(line => line.padEnd(dim).split(''))
        const size = (grid.length + 1) / 2

        this.emptyGrid(size)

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


        forEach2D(grid, (value, row, col) => {
            try {
                if (row % 2 === 0 && col % 2 === 0) {
                    if (value === '_') {
                        this.clearGiven(row / 2, col / 2)
                    } else {
                        this.setGiven(row / 2, col / 2, +value)
                    }
                }
                if (row % 2 === 0 && col % 2 === 1) {
                    this.setConstraint(row / 2, (col - 1) / 2, toSign(value, 'right'), 'right')
                }
                if (row % 2 === 1 && col % 2 === 0) {
                    this.setConstraint((row - 1) / 2, col / 2, toSign(value, 'bottom'), 'bottom')
                }
                if (row % 2 === 1 && col % 2 === 1 && value !== ' ') throw new Error('No sign at intersection')
            } catch (e) {
                const reason = e instanceof Error ? e.message : String(e)

                throw new Error(`Line ${row + 1}, column ${col + 1} : ${reason}`, {cause: e})
            }
        })

        return this
    }

    toPuzzle(): FutoshikiPuzzle {
        return {
            size: this.#size,
            givens: map2D(this.#cells, cell => cell.given),
            inequalities: {
                right: map2D(this.#cells, cell => cell.right),
                bottom: map2D(this.#cells, cell => cell.bottom),
            }
        }
    }

    /**
     * Validates the candidates given by the user.
     */
    validateCandidates(): void {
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
    }

    hasContradiction(cell: FutoshikiCell): boolean {
        return cell.contradiction.value
            || cell.contradiction.right
            || cell.contradiction.bottom
            || cell.contradiction.left
            || cell.contradiction.top
    }

    #checkInequality(cell: FutoshikiCell): void {
        const {row, col} = cell

        const adjacents = getAdjacentCells(this.#cells, row, col)

        const value = this.getCellValue(cell)

        // No need to do any inequality check
        if (value === 0) return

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

    getCellValue(cell: FutoshikiCell) {
        return cell.given > 0
            ? cell.given
            : cell.candidate
    }

}