import type {FutoshikiInequalityType, FutoshikiPuzzle, RowCol} from "./futoshiki.types";
import {createGrid, forEach2D} from "../grid";
import {bits} from "../bits";

class UnsolvableError extends Error {
    override message: string
    override cause: RowCol

    constructor(value: RowCol) {
        super();
        this.message = "Puzzle cannot be solved"
        this.cause = value
    }
}

interface InequalitiesType {
    right: FutoshikiInequalityType[][]
    bottom: FutoshikiInequalityType[][]
}


interface RowColMask extends RowCol {
    mask: number
}

export interface SolverInterface {
    solution: number[][] | null,    // Result of the puzzle
    unique: boolean,
    ambiguousCells: RowColMask[]
}

/**
 * Futoshiki Solver - using bit and backtracing.
 * @param puzzle
 * @constructor
 */
export function solveFutoshiki(puzzle: FutoshikiPuzzle): SolverInterface {
    return new FutoshikiSearch(puzzle).run()
}

class FutoshikiSearch {
    #size: number
    #grid: number[][]
    #inequalities: InequalitiesType
    #candidates: number[][] = []

    #queue: RowCol[] = []
    #queued: boolean[][] = []

    #gridQueue: { row: number, col: number, grid: number[][] }[] = []

    constructor(puzzle: FutoshikiPuzzle) {
        this.#size = puzzle.size
        this.#grid = puzzle.givens.map(row => [...row])
        this.#inequalities = puzzle.inequalities
    }

    run(): SolverInterface {

        /* Initialize the grid
        - if given is not 0 => set it
        - if given is 0 => add the full list of candidates.
        */
        this.#candidates = createGrid(this.#size,
            (row, col) => {
                return this.#grid[row][col] === 0
                    ? bits.full(this.#size)
                    : bits.bit(this.#grid[row][col])
            }
        )

        // create the queue
        this.#queued = createGrid<boolean>(this.#size, () => false)

        forEach2D(this.#candidates, (value, row, col) => {
            /** A single value is given
             * -> get all the cells in the row and cols, except itself.
             * -> automatically includes the inequalities!
             */
            if (bits.isSingle(value)) {
                this.#enqueueRelatedCells(row, col)
                return
            }

            if (this.#inequalities.right[row][col]
                || this.#inequalities.bottom[row][col]) this.#enqueue(row, col)
        })

        /**
         * Start the propagation and runs while no errors.
         */

        let solutionCount = 0
        let firstAmbiguousCells: RowColMask[] = []
        let resolvedPuzzle: number[][] | undefined = undefined

        do {
            // If there is something in the queue, get the last item
            // On init, the gridQueue is empty
            // Afterward, pop a new guessing grid, reducing the grid queue.
            if (this.#gridQueue.length > 0) this.#popGrid()

            // Try to resolve the grid using orthogonal, inequalities and subsets
            // without guessing

            const validated = this.#validateGrid()

            if (validated.result === 'resolved') {
                // A solution exist
                solutionCount++

                if (resolvedPuzzle === undefined) {
                    resolvedPuzzle = createGrid(
                        this.#size,
                        (row, col) => bits.values(this.#candidates[row][col])[0]
                    )
                }
            } else if (validated.result === 'ambiguous') {
                // Not everything is "single" => must do a new guess.

                // store the ambiguousCells (this is the very first time there are ambiguous cells)
                if (firstAmbiguousCells.length === 0) {
                    firstAmbiguousCells = validated.cause
                }

                // apply guess
                this.#guessGrid()
            } else {
                // This solution is not working.
                if (this.#gridQueue.length === 0 && solutionCount === 0) {
                    return this.#unsolvablePuzzle(validated.cause)
                }
            }

        } while (this.#gridQueue.length > 0 && solutionCount < 2)

        return solutionCount === 1
            ? this.#uniquePuzzle(resolvedPuzzle!)
            : this.#multiplePuzzle(resolvedPuzzle!, firstAmbiguousCells)
    }

    #unsolvablePuzzle(cause: RowColMask[]): SolverInterface {
        return {
            solution: null,
            unique: false,
            ambiguousCells: cause
        }
    }

    #uniquePuzzle(solution: number[][]): SolverInterface {
        return {
            solution,
            unique: true,
            ambiguousCells: []
        }
    }

    #multiplePuzzle(solution: number[][], cause: RowColMask[]): SolverInterface {
        return {
            solution,
            unique: false,
            ambiguousCells: cause
        }
    }

    #validateGrid(): { result: 'resolved' | 'ambiguous' | 'contradiction', cause: RowColMask[] } {
        try {
            this.#propagate()
        } catch (e) {
            if (e instanceof UnsolvableError) {
                // puzzle cannot be solved.
                const {row, col} = e.cause
                return {result: 'contradiction', cause: [{row, col, mask: 0}]}
            } else {
                // should not happen -> means there is a bug !
                throw new Error('Futoshiki Solver, unknown error', {cause: e})
            }
        }

        const ambiguous: RowColMask[] = []
        forEach2D(this.#candidates, (mask, row, col) => {
            if (!bits.isSingle(mask)) ambiguous.push({row, col, mask})
        })

        if (ambiguous.length > 0) {
            return {
                result: 'ambiguous',
                cause: ambiguous
            }
        }

        return {
            result: 'resolved',
            cause: []
        }
    }

    #guessGrid() {
        // Search for the cells with the lowest number of candidates (but not unique).
        let cell: RowCol = {row: 0, col: 0}
        let count: number = this.#size + 1

        forEach2D(this.#candidates, (mask, row, col) => {
            if (bits.isSingle(mask)) return

            if (bits.count(mask) < count) {
                count = bits.count(mask)
                cell = {row, col}
            }
        })

        const row = cell.row
        const col = cell.col
        const grid = createGrid(
            this.#size,
            (row, col) => this.#candidates[row][col]
        )

        this.#gridQueue.push({row, col, grid})
    }

    #popGrid() {
        // Reset queue
        this.#queue = []
        this.#queued = createGrid<boolean>(this.#size, () => false)

        if (this.#gridQueue.length === 0) {
            // No grid anymore ! WHAT TO DO?
            return
        }

        const {row, col, grid} = this.#gridQueue.pop()!

        // Copy the new grid.
        this.#candidates = createGrid(
            this.#size,
            (row, col) => grid[row][col]
        )

        // The cell is the last one to manage.
        const lowest = bits.lowest(grid[row][col])

        // Remove the lowest value from the "guess grid"
        grid[row][col] = bits.remove(grid[row][col], lowest)

        // There is still some more guess to do - add it agin.
        if (grid[row][col] !== 0) {
            this.#gridQueue.push({row, col, grid})
        }

        // Add the new cell to the queue.
        const updated = this.#setMask(row, col, bits.bit(lowest))
        if (!updated) this.#enqueueRelatedCells(row, col)
    }

    /**
     * Add an item to the queue.
     * @param row
     * @param col
     * @private
     */
    #enqueue(row: number, col: number) {
        if (this.#queued[row][col]) return
        this.#queued[row][col] = true
        this.#queue.push({row, col})
    }

    #propagate(): boolean {
        while (this.#queue.length > 0) {

            const {row, col} = this.#queue.pop()!

            this.#queued[row][col] = false

            // Filter row and column
            this.#filterOrthogonal(row, col)

            // Filter inequalities
            this.#filterInequality(row, col)

            // Filter subsets
            this.#filterSubsets(row, 'row')
            this.#filterSubsets(col, 'col')
        }

        return true
    }

    #setMask(row: number, col: number, mask: number): boolean {
        if (mask === this.#candidates[row][col]) return false // same mask - no change.
        this.#candidates[row][col] = mask

        if (mask === 0) throw new UnsolvableError({row, col})

        this.#enqueueRelatedCells(row, col)

        return true
    }

    #filterOrthogonal(row: number, col: number): boolean {

        let mask = this.#candidates[row][col]

        for (let i = 0; i < this.#size; i++) {
            if (i !== col && bits.isSingle(this.#candidates[row][i])) {
                mask = bits.difference(mask, this.#candidates[row][i])
            }

            if (i !== row && bits.isSingle(this.#candidates[i][col])) {
                mask = bits.difference(mask, this.#candidates[i][col])
            }
        }

        return this.#setMask(row, col, mask)
    }

    /**
     * Related cells return the cells that must be changed for propagation.
     * If the current cell is now a single value, return all cells in the row and cols
     * If the current cell has inequalities, return all adjacent cell with inequalities
     * @param row
     * @param col
     * @private
     */
    #relatedCells(row: number, col: number): RowCol[] {
        let related: RowCol[] = []
        if (bits.isSingle(this.#candidates[row][col])) {
            // the value is now defined => propagate to all col and row.
            for (let i = 0; i < this.#size; i++) {
                if (i !== col) related.push({row, col: i})
                if (i !== row) related.push({row: i, col})
            }

            // No need to add the inequalities , becaus they are adjacent and already added.
            return related
        }

        if (this.#inequalities.right[row][col]) related.push({row, col: col + 1})
        if (this.#inequalities.bottom[row][col]) related.push({row: row + 1, col})

        if (col > 0 && this.#inequalities.right[row][col - 1]) related.push({row: row, col: col - 1})
        if (row > 0 && this.#inequalities.bottom[row - 1][col]) related.push({row: row - 1, col})

        return related
    }

    #enqueueRelatedCells(row: number, col: number) {
        const cells = this.#relatedCells(row, col)
        cells.forEach(({row, col}) => this.#enqueue(row, col))

        return cells
    }

    #filterInequality(row: number, col: number): boolean {
        let changed: boolean = false

        // X to right
        if (this.#inequalities.right[row][col] !== null) {
            const localChange = this.#inequalities.right[row][col] === '>'
                ? this.#filterInequalityProcess(row, col, row, col + 1)
                : this.#filterInequalityProcess(row, col + 1, row, col)
            changed = changed || localChange
        }

        // X to bottom
        if (this.#inequalities.bottom[row][col] !== null) {
            const localChange = this.#inequalities.bottom[row][col] === '>'
                ? this.#filterInequalityProcess(row, col, row + 1, col)
                : this.#filterInequalityProcess(row + 1, col, row, col)
            changed = changed || localChange
        }

        // left to X
        if (col > 0 && this.#inequalities.right[row][col - 1] !== null) {
            const localChange = this.#inequalities.right[row][col - 1] === '>'
                ? this.#filterInequalityProcess(row, col - 1, row, col)
                : this.#filterInequalityProcess(row, col, row, col - 1)
            changed = changed || localChange
        }

        // top to X
        if (row > 0 && this.#inequalities.bottom[row - 1][col] !== null) {
            const localChange = this.#inequalities.bottom[row - 1][col] === '>'
                ? this.#filterInequalityProcess(row - 1, col, row, col)
                : this.#filterInequalityProcess(row, col, row - 1, col)
            changed = changed || localChange
        }

        return changed
    }

    #filterInequalityProcess(highestRow: number, highestCol: number, lowestRow: number, lowestCol: number): boolean {
        let highestMask = this.#candidates[highestRow][highestCol]
        let lowestMask = this.#candidates[lowestRow][lowestCol]

        // Remove from the highestMask everything below or equal to the lowest value from lowestMask
        const lowest = bits.lowest(lowestMask)
        highestMask = bits.remove(highestMask, lowest)
        highestMask = bits.difference(highestMask, bits.below(lowest))

        // Remove trom the lowestMask everything above or equal to the greatest value from highestMask
        const highest = bits.highest(highestMask)
        lowestMask = bits.remove(lowestMask, highest)
        lowestMask = bits.difference(lowestMask, bits.above(highest, this.#size))

        // Check if something has changed.
        let changed: boolean = false
        if (highestMask !== this.#candidates[highestRow][highestCol]) {
            const localChange = this.#setMask(highestRow, highestCol, highestMask)
            changed = changed || localChange
        }
        if (lowestMask !== this.#candidates[lowestRow][lowestCol]) {
            const localChange = this.#setMask(lowestRow, lowestCol, lowestMask)
            changed = changed || localChange
        }

        return changed
    }

    #filterSubsets(index: number, direction: 'row' | 'col'): boolean {
        // Do something

        return false
    }
}