import type {FutoshikiConfig, FutoshikiInequalityType, FutoshikiPuzzle, RowCol} from "./futoshiki.types"
import {createGrid, every2D, filter2D, forEach2D, forEachInColumn, forEachInOrthogonal, forEachInRow} from "../grid"
import {bits} from "../bits"

class UnsolvableError extends Error {
    override message: string
    override cause: RowCol

    constructor(value: RowCol) {
        super()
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
    ambiguousCells: RowColMask[],
    unresolved: boolean
}

/**
 * Futoshiki Solver - using bit and backtracing.
 * @param puzzle
 * @param config
 * @constructor
 */
export function solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): SolverInterface {
    return new FutoshikiSearch(puzzle, config).run()
}

class FutoshikiSearch {
    #size: number
    #grid: number[][]
    #inequalities: InequalitiesType
    #candidates: number[][] = []

    #queue: RowCol[] = []
    #queued: boolean[][] = []

    #gridQueue: { row: number, col: number, grid: number[][] }[] = []

    #counter: {
        'propagate': number,
        'ortho': number,
        'inequality': number,
        'subsets': number,
        'guess': number,
        'singles': number,
        'guesses': number
    }

    #config: FutoshikiConfig

    constructor(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>) {
        this.#size = puzzle.size
        this.#grid = puzzle.givens.map(row => [...row])
        this.#inequalities = puzzle.inequalities

        this.#counter = {
            'propagate': 0,
            'ortho': 0,
            'inequality': 0,
            'subsets': 0,
            'guess': 0,
            'singles': 0,
            'guesses': 0
        }

        this.#config = Object.assign(
            {}, {
                subsets: true,
                guesses: true,
                maxGuesses: Infinity
            }, config
        )

    }

    run(): SolverInterface {
        this.#counter = {
            'propagate': 0,
            'ortho': 0,
            'inequality': 0,
            'subsets': 0,
            'guess': 0,
            'singles': 0,
            'guesses': 0
        }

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


        // DONE
        // console.table(this.#counter)

        return solutionCount === 1
            ? this.#uniquePuzzle(resolvedPuzzle!)
            : this.#multiplePuzzle(resolvedPuzzle!, firstAmbiguousCells)
    }

    #unsolvablePuzzle(cause: RowColMask[]): SolverInterface {
        return {
            solution: null,
            unique: false,
            ambiguousCells: cause,
            unresolved: true
        }
    }

    #uniquePuzzle(solution: number[][]): SolverInterface {
        return {
            solution,
            unique: true,
            ambiguousCells: [],
            unresolved: false
        }
    }

    #multiplePuzzle(solution: number[][], cause: RowColMask[]): SolverInterface {
        return {
            solution,
            unique: false,
            ambiguousCells: cause,
            unresolved: false
        }
    }

    #validateGrid(): { result: 'resolved' | 'ambiguous' | 'contradiction', cause: RowColMask[] } {

        // Manage all values in the queue
        let modified = true

        while (modified) {
            try {
                modified = false

                // Basic (ortho or inequality)
                this.#propagate()

                if (this.#isResolved()) {
                    return {
                        result: 'resolved',
                        cause: []
                    }
                }

                // No more in queue.
                for (let i = 0; i < this.#size; i++) {
                    const colModified = this.#filterSubsets(i, 'col')
                    const rowModified = this.#filterSubsets(i, 'row')

                    modified = modified || colModified || rowModified
                }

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

            if (this.#isResolved()) {
                return {
                    result: 'resolved',
                    cause: []
                }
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
    #validateGrid2(): { result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved', cause: RowColMask[] } {
        let modified = true

        try {
            while (modified) {
                // Set to not modified
                modified = false

                // for all singles, remove their value from each col/row.
                const singleModified = this.#cleanSingles()
                modified = modified || singleModified

                if (modified) continue
                if (this.#isResolved()) {
                    return {
                        result: 'resolved',
                        cause: []
                    }
                }

                const inequalitiesModified = this.#cleanInequalities()
                modified = modified || inequalitiesModified

                if (modified) continue
                if (this.#isResolved()) {
                    return {
                        result: 'resolved',
                        cause: []
                    }
                }

                if (this.#config.subsets) {
                    const subsetModified = this.#cleanSubsets()
                    modified = modified || subsetModified

                    if (modified) continue
                    if (this.#isResolved()) {
                        return {
                            result: 'resolved',
                            cause: []
                        }
                    }
                }

                if (this.#config.guesses) {
                    const ambiguous: RowColMask[] = []
                    forEach2D(this.#candidates, (mask, row, col) => {
                        if (!bits.isSingle(mask)) ambiguous.push({row, col, mask})
                    })

                    // Basically, if here, there should be something in ambiguous
                    if (ambiguous.length > 0) {
                        return {
                            result: 'ambiguous',
                            cause: ambiguous
                        }
                    }
                }

                // If here - means we have done everything we can
                // => unresolved
                return {
                    result: 'unresolved',
                    cause: []
                }
            }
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


        return {
            result: 'unresolved',
            cause: []
        }
    }

    #setMaskClean(row: number, col: number, mask: number): boolean {
        if (mask === 0) throw new UnsolvableError({row, col})
        if (mask === this.#candidates[row][col]) return false

        this.#candidates[row][col] = mask

        if (bits.isSingle(mask)) this.#counter.singles++

        return true
    }

    #cleanSingles(): boolean {
        let modified = false
        const singles = filter2D(this.#candidates, mask => bits.isSingle(mask))

        singles.forEach(({value: mask, row, col}) => {
            const value = bits.values(mask)[0]

            forEachInOrthogonal(this.#candidates, row, col, (mask, row, col) => {
                if (bits.has(mask, value)) {
                    const maskModified = this.#setMaskClean(row, col, bits.remove(mask, value))
                    modified = modified || maskModified
                }
            })

        })

        return modified
    }

    #cleanInequalities(): boolean {
        let modified = false
        const rightInequalities = filter2D(this.#inequalities.right, inequality => inequality !== null)
        const bottomInequalities = filter2D(this.#inequalities.bottom, inequality => inequality !== null)

        rightInequalities.forEach(({value: inequality, row, col}) => {
            const rightModified = col < this.#size - 1 && inequality === '>'
                ? this.#cleanInequality(row, col, row, col + 1)
                : this.#cleanInequality(row, col + 1, row, col)
            modified = modified || rightModified
        })

        bottomInequalities.forEach(({value: inequality, row, col}) => {
            const bottomModified = row < this.#size - 1 && inequality === '>'
                ? this.#cleanInequality(row, col, row + 1, col)
                : this.#cleanInequality(row + 1, col, row, col)
            modified = modified || bottomModified
        })

        return modified
    }

    #cleanInequality(highestRow: number, highestCol: number, lowestRow: number, lowestCol: number): boolean {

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
        let changed = false
        if (highestMask !== this.#candidates[highestRow][highestCol]) {
            const localChange = this.#setMaskClean(highestRow, highestCol, highestMask)
            changed = changed || localChange
        }
        if (lowestMask !== this.#candidates[lowestRow][lowestCol]) {
            const localChange = this.#setMaskClean(lowestRow, lowestCol, lowestMask)
            changed = changed || localChange
        }

        return changed

    }

    #cleanSubsets(): boolean {
        let modified = false
        for (let i = 0; i < this.#size; i++) {
            const colModified = this.#cleanSubsetsDirection(i, 'col')
            const rowModified = this.#cleanSubsetsDirection(i, 'row')

            modified = modified || colModified || rowModified
        }

        return modified
    }

    #cleanSubsetsDirection(index: number, direction: 'col' | 'row'): boolean {
        let subsetModified = false
        let modified: boolean

        const forEachIn = direction === 'col'
            ? forEachInColumn
            : forEachInRow

        do {
            modified = false
            const groups = this.#groupCellsByMask(index, direction)
                .filter(item => item.length === item.cellCount)

            for (const group of groups) {
                forEachIn(this.#candidates, index, ((mask, row, col) => {
                    if (mask !== group.mask) {
                        // Remove mask from value.
                        const maskModified = this.#setMaskClean(row, col, bits.difference(mask, group.mask))
                        modified = modified || maskModified
                    }
                }))

                if (modified) break
            }

            subsetModified ||= modified
        } while (modified)


        return subsetModified
    }

    #doAmbiguous(): boolean {
        return false
    }

    #isResolved(): boolean {
        return every2D(this.#candidates, (mask, row, col) => {
            if (!bits.isSingle(mask)) return false

            if (!this.#checkInequality(row, col, 'col')) return false

            if (!this.#checkInequality(row, col, 'row')) return false

            return true
        })
    }

    #checkInequality(row: number, col: number, direction: 'col' | 'row'): boolean {
        const inequality = direction === 'col'
            ? this.#inequalities.bottom[row][col]
            : this.#inequalities.right[row][col]

        if (inequality === null) return true
        const sideRow = direction === 'col' ? row + 1 : row
        const sideCol = direction === 'col' ? col : col + 1

        const higher = inequality === '>'
            ? bits.values(this.#candidates[row][col])[0]
            : bits.values(this.#candidates[sideRow][sideCol])[0]

        const lower = inequality === '>'
            ? bits.values(this.#candidates[sideRow][sideCol])[0]
            : bits.values(this.#candidates[row][col])[0]

        return higher > lower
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

        this.#counter.guesses++
        this.#gridQueue.push({row, col, grid})
    }

    #popGrid() {
        this.#counter.guess++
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
        this.#counter.propagate++
        while (this.#queue.length > 0) {

            const {row, col} = this.#queue.pop()!

            this.#queued[row][col] = false

            // Filter row and column
            this.#filterOrthogonal(row, col)

            // Filter inequalities
            this.#filterInequality(row, col)
        }

        return true
    }

    #setMask(row: number, col: number, mask: number): boolean {
        if (mask === this.#candidates[row][col]) return false // same mask - no change.

        // Store the new mask
        this.#candidates[row][col] = mask

        // The mask is null => unsolvable.
        if (mask === 0) throw new UnsolvableError({row, col})

        // Enque the related cells.
        this.#enqueueRelatedCells(row, col)

        return true
    }

    #filterOrthogonal(row: number, col: number): boolean {
        this.#counter.ortho++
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
        this.#counter.inequality++
        let changed = false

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
        let changed = false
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
        this.#counter.subsets++
        let subsetModified = false
        let modified: boolean

        const forEachIn = direction === 'col'
            ? forEachInColumn
            : forEachInRow

        do {
            modified = false
            const groups = this.#groupCellsByMask(index, direction)
                .filter(item => item.length === item.cellCount)

            for (const group of groups) {
                forEachIn(this.#candidates, index, ((mask, row, col) => {
                    if (mask !== group.mask) {
                        // Remove mask from value.
                        const maskModified = this.#setMask(row, col, bits.difference(mask, group.mask))
                        modified = modified || maskModified
                    }
                }))

                if (modified) break
            }

            subsetModified ||= modified
        } while (modified)


        return subsetModified
    }

    #groupCellsByMask(index: number, direction: 'row' | 'col') {

        const cells = direction === 'row'
            ? this.#candidates[index]
            : this.#candidates.map(row => row[index])

        const cellsGroups: Record<number, { cellCount: number, mask: number, length: number }> = {}
        cells.forEach((mask) => {
            if (!cellsGroups[mask]) {
                cellsGroups[mask] = {
                    cellCount: 0,
                    mask,
                    length: bits.count(mask),
                }
            }

            cellsGroups[mask].cellCount++
        })

        const groups = Object.values(cellsGroups)
        groups.sort((a, b) => a.mask - b.mask)

        if (groups.some(item => item.length < item.cellCount)) {
            // more than n cells shares n candidates.
            if (direction === 'col') {
                throw new UnsolvableError({row: 0, col: index})
            } else {
                throw new UnsolvableError({row: index, col: 0})
            }
        }

        return groups
    }
}