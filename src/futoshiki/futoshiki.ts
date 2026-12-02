import type {
    CellDirection,
    FutoshikiCell,
    FutoshikiConfig,
    FutoshikiInequalityType,
    FutoshikiPuzzle
} from "./futoshiki.types"
import {createGrid, forEach2D, getAdjacentCells, getOrthogonals, map2D} from "../grid"
import {validateInteger, validateSize} from "../validate"
import {generateFutoshikiPuzzle} from "./futoshiki.generator"

/**
 * A Futoshiki game: a grid of cells, with displayed values (givens), inequality signs
 * between neighbour cells, and the values entered by the user.
 *
 * Rows and columns start at 0.
 */
export class Futoshiki {
    #size = 0
    #cells: FutoshikiCell[][] = []

    /**
     * @param size - when given, a puzzle of this size is generated (see `generate`)
     * @param config - the options of the generation (see `generate`)
     */
    constructor(size?: number, config?: Partial<FutoshikiConfig>) {
        if (size !== undefined) this.generate(size, config)
    }

    // ---------------------------------------------------------------------------
    // Accessors
    // ---------------------------------------------------------------------------

    /** The cells of the game, by row then by column. */
    get grid(): FutoshikiCell[][] {
        return this.#cells
    }

    /** The number of rows (and of columns) of the grid. */
    get size(): number {
        return this.#size
    }

    // ---------------------------------------------------------------------------
    // Creation
    // ---------------------------------------------------------------------------

    /**
     * Resets the game to an empty grid: no value, no sign.
     *
     * @param size - the size of the grid, from 1 to 9
     * @returns this game
     * @throws if the size is not valid
     */
    emptyGrid(size: number): this {
        this.#size = validateSize(size, 1, 9)
        this.#cells = createGrid<FutoshikiCell>(
            this.#size,
            (row, col) =>
                this.#createCell(row, col)
        )

        return this
    }

    /**
     * Generates a new puzzle with exactly one solution.
     *
     * @param size - the size of the grid, from 3 to 9
     * @param config - the options given to the solver (see `FutoshikiConfig`)
     * @returns this game
     * @throws if the size is not valid
     */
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

    /**
     * Reads a puzzle from a text of 2n-1 lines of 2n-1 characters (lines may be shorter, they are padded).
     *
     * Lines and columns of the text start at 0:
     * - even line, even column: a value from 1 to n, or `_` for an empty cell (0 and a space are read as empty too)
     * - even line, odd column: `<`, `>` or a space (sign between two cells of a row)
     * - odd line, even column: `^` (the upper cell is lower), `v` (the upper cell is greater) or a space
     * - odd line, odd column: a space
     *
     * @param text - the puzzle as text
     * @returns this game
     * @throws if the text is not valid; the message gives the line and the column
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
                    this.setSign(row / 2, (col - 1) / 2, toSign(value, 'right'), 'right')
                }
                if (row % 2 === 1 && col % 2 === 0) {
                    this.setSign((row - 1) / 2, col / 2, toSign(value, 'bottom'), 'bottom')
                }
                if (row % 2 === 1 && col % 2 === 1 && value !== ' ') throw new Error('No sign at intersection')
            } catch (e) {
                const reason = e instanceof Error ? e.message : String(e)

                throw new Error(`Line ${row + 1}, column ${col + 1} : ${reason}`, {cause: e})
            }
        })

        return this
    }

    // ---------------------------------------------------------------------------
    // Edition
    // ---------------------------------------------------------------------------

    /**
     * Hides the displayed value of a cell.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @returns this game
     * @throws if the coordinates are not valid
     */
    clearGiven(row: number, col: number): this {
        this.validateCoordinates(row, col)

        this.#cells[row][col].given = 0
        return this
    }

    /**
     * Sets the displayed value of a cell.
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
        return this
    }

    /**
     * Sets the inequality sign between a cell and its right or bottom neighbour.
     * The sign is always stored on the left or top cell.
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

        return this
    }

    // ---------------------------------------------------------------------------
    // Queries
    // ---------------------------------------------------------------------------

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
     * Gets the value of a cell: the displayed value if there is one, else the value of the user.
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
     * Gets the cells of a column, from top to bottom.
     *
     * @param col - the column
     * @returns the cells of the column
     * @throws if the column is not valid
     */
    getColumn(col: number): FutoshikiCell[] {
        validateInteger(col, 0, this.#size - 1, 'col')
        return this.#cells.map(line => line[col])
    }

    /**
     * Gets the cells of a row, from left to right.
     *
     * @param row - the row
     * @returns a copy of the row
     * @throws if the row is not valid
     */
    getRow(row: number): FutoshikiCell[] {
        validateInteger(row, 0, this.#size - 1, 'row')
        return [...this.#cells[row]]
    }

    /**
     * Tells if a cell has a contradiction, whatever its kind.
     *
     * @param cell - the cell
     * @returns true if the last validation found a contradiction on this cell
     */
    hasContradiction(cell: FutoshikiCell): boolean {
        return cell.contradiction.value
            || cell.contradiction.right
            || cell.contradiction.bottom
            || cell.contradiction.left
            || cell.contradiction.top
    }

    /**
     * Tells if the value of a cell is displayed.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @returns true if the cell has a displayed value
     */
    isGiven(row: number, col: number): boolean {
        return this.#cells[row][col].given > 0
    }

    /**
     * Gets the puzzle: the displayed values and the signs, without the values of the user.
     *
     * @returns a copy of the puzzle, ready for the solver
     */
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
        validateInteger(row, 0, this.#size - 1, 'row')
        validateInteger(col, 0, this.#size - 1, 'col')
    }

    /**
     * Validates the values given by the user: the contradictions of every cell are reset, then
     * flagged again (same value in a row or a column, inequality sign not respected).
     * Only the cells that have a value are checked.
     */
    validateUserValues(): void {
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

    // ---------------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------------

    /**
     * Creates a cell, without sign and without contradiction.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param value - the real value
     * @param given - the displayed value
     * @returns the new cell
     * @throws if the coordinates are not valid
     */
    #createCell(row: number, col: number, value = 0, given = 0): FutoshikiCell {
        this.validateCoordinates(row, col)
        return {
            row, col, value, given,
            userValue: 0,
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

}
