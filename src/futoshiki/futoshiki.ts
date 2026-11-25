import type {CellDirection, FutoshikiCellView, FutoshikiInequalityType} from "./futoshiki.types";
import {fillGrid} from "../fillGrid";
import {createGrid, forEach2D} from "../grid";
import {validateInteger, validateSize} from "../validate";

export class Futoshiki {
    #size: number = 0
    #cells: FutoshikiCellView[][] = []

    constructor(size?: number) {
        if (size !== undefined) this.generate(size)
    }

    get grid(): FutoshikiCellView[][] {
        return this.#cells
    }

    generate(size: number): this {
        this.#size = validateSize(size, 1, 9)
        this.#fillGrid()
        return this
    }

    emptyGrid(size: number): this {
        this.#size = validateSize(size, 1, 9)
        this.#cells = createGrid<FutoshikiCellView>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col)
        )

        return this
    }

    setEmptyCell(row: number, col: number): this {
        validateInteger(row, 0, this.#size - 1, 'row')
        validateInteger(col, 0, this.#size - 1, 'col')

        this.#cells[row][col].value = 0
        return this
    }

    setValue(row: number, col: number, value: number): this {
        validateInteger(row, 0, this.#size - 1, 'row')
        validateInteger(col, 0, this.#size - 1, 'col')
        validateInteger(value, 1, this.#size, 'value')

        this.#cells[row][col].value = value
        return this
    }

    setConstraint(row: number, col: number, sign: FutoshikiInequalityType, direction: "right" | "bottom"): this {
        validateInteger(row, 0, this.#size - 1, 'row')
        validateInteger(col, 0, this.#size - 1, 'col')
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

        this.#cells = createGrid<FutoshikiCellView>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col, grid[row][col])
        )

        forEach2D(this.#cells, (cell) => {
            cell.bottom = this.#inequalityWith(cell, "bottom")
            cell.right = this.#inequalityWith(cell, "right")
        })
    }

    #createCell(row: number, col: number, value: number = 0): FutoshikiCellView {
        return {
            row, col,
            value: value,
            given: null,
            right: null,
            bottom: null
        }
    }

    #inequalityWith(reference: FutoshikiCellView, direction: CellDirection): FutoshikiInequalityType {
        const adjacent = this.#getAdjacentCell(reference, direction)

        if (adjacent === null) return null

        return reference.value > adjacent.value ? ">" : "<"
    }

    #getAdjacentCell(reference: FutoshikiCellView, direction: CellDirection): FutoshikiCellView | null {
        const n = this.#size
        let {row, col} = reference
        if (direction === "top") row--
        if (direction === "bottom") row++

        if (direction === "left") col--
        if (direction === "right") col++

        if (row < 0 || row >= n || col < 0 || col >= n) return null

        return this.#cells[row][col]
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
                        this.setEmptyCell(row / 2, col / 2)
                    } else {
                        this.setValue(row / 2, col / 2, +value)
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
}