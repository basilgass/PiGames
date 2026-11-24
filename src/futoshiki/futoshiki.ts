import type {CellDirection, FutoshikiCell, FutoshikiInequalityType} from "./futoshiki.types";
import {fillGrid} from "../fillGrid";
import {createGrid, forEach2D} from "../grid";
import {validateSize} from "../validate";

export class Futoshiki {
    #size: number = 0
    #cells: FutoshikiCell[][] = []

    constructor(size: number = 4) {
        this.generate(size)
    }

    get grid(): FutoshikiCell[][] {
        return this.#cells
    }

    generate(size: number) {
        this.#size = validateSize(size, 1, 9)
        this.#fillGrid()
    }

    /**
     * Fill the grid with random number, from 1 to this.#size
     * Not two same number in the same row or the same column.
     * @private
     */
    #fillGrid(): void {
        const grid = fillGrid(this.#size)

        this.#cells = createGrid<FutoshikiCell>(this.#size, (row, col) => {
            return {
                row, col,
                value: grid[row][col],
                locked: true,
                candidate: null,
                suggestion: [],
                inequality: {
                    top: {value: null, visible: true},
                    bottom: {value: null, visible: true},
                    left: {value: null, visible: true},
                    right: {value: null, visible: true}
                }
            }
        })

        forEach2D(this.#cells, (cell) => {
            cell.inequality.top.value = this.#inequalityWith(cell, "top")
            cell.inequality.bottom.value = this.#inequalityWith(cell, "bottom")
            cell.inequality.left.value = this.#inequalityWith(cell, "left")
            cell.inequality.right.value = this.#inequalityWith(cell, "right")
        })
    }

    #inequalityWith(reference: FutoshikiCell, direction: CellDirection): FutoshikiInequalityType {
        const adjacent = this.#getAdjacentCell(reference, direction)

        if (adjacent === null) return null

        return reference.value > adjacent.value ? ">" : "<"
    }

    #getAdjacentCell(reference: FutoshikiCell, direction: CellDirection): FutoshikiCell | null {
        const n = this.#size
        let {row, col} = reference
        if (direction === "top") row--
        if (direction === "bottom") row++

        if (direction === "left") col--
        if (direction === "right") col++

        if (row < 0 || row >= n || col < 0 || col >= n) return null

        return this.#cells[row][col]
    }
}