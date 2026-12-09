import type {
    FutoshikiConfig,
    FutoshikiDeductionTechnique,
    FutoshikiInequalityType,
    FutoshikiPuzzle,
    RowCol
} from "./futoshiki.types"
import {createGrid, every2D, forEach2D, forEachInColumn, forEachInOrthogonal, forEachInRow} from "../grid"
import {bits} from "../bits"

/** A cell with the mask of its candidates. */
interface RowColMask extends RowCol {
    mask: number
}

/** A cell that the logic of the solver has found, with the value and the technique that found it. */
export interface SolverDeduction<T> {
    /** The row of the cell, starting at 0. */
    row: number,
    /** The column of the cell, starting at 0. */
    col: number,
    /** The value of the cell, the same as in the solution. */
    value: number,
    /** The technique of the logic that found the value. */
    technique: T
}

/** The answer of the solver. */
export interface SolverResult {
    /** A solution (the first one found), or `null` when there is none or when the search stopped early. */
    solution: number[][] | null,
    /** True only when the puzzle has exactly one solution, proven by the whole search. */
    unique: boolean,
    /**
     * - several solutions: the ambiguous cells of the first grid that needed a guess
     * - no solution: the cell where the contradiction was found, with a mask equal to 0
     * - otherwise: empty
     */
    ambiguousCells: RowColMask[],
    /**
     * True when no solution was found: the puzzle is contradictory (`ambiguousCells` holds one cell
     * with a mask of 0), or the search stopped early because guesses are disabled or `maxGuesses`
     * is reached (`ambiguousCells` is empty).
     */
    unresolved: boolean,
    /**
     * With the option `trackDeductions`: the cells found by the logic before the first guess, in the order they
     * are found, each one once. They are the same with or without guesses, and the cells that are given are never
     * listed. Empty without the option.
     */
    deductions: SolverDeduction<FutoshikiDeductionTechnique>[]
    /**
     * The number of guesses of the whole search: every time the solver was stuck and had to try the values of a
     * cell, it counts one, in any branch. It is the same as the number of guesses needed when `unique` is true
     * (the search then goes through the whole tree), and it stops at `maxGuesses` when the search is interrupted.
     * 0 means that the logic alone solved the puzzle.
     */
    guesses: number
    /**
     * The level of the puzzle, from 0 to 6, given by the same search (see `rateDifficulty`):
     * - 0: the basic logic is enough (singles, inequalities, hidden singles)
     * - 1: the logic needs the subsets
     * - 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses
     *
     * `null` when the puzzle is not proven unique (several solutions, none, or a search stopped early).
     * The level is the one of the search that was made: it follows the options. Without `subsets`, a puzzle that
     * needs them is rated by its guesses, so the level is the one of the default options only with them.
     */
    difficultyRating: number | null
}

/** The state of a grid after the logic has been applied as far as it goes. */
interface GridValidation {
    /**
     * - `resolved`: every cell has a single value and every sign is respected
     * - `ambiguous`: stuck, a guess is needed
     * - `contradiction`: the grid cannot be solved
     * - `unresolved`: stuck, and guesses are disabled
     */
    result: 'resolved' | 'ambiguous' | 'contradiction' | 'unresolved',
    /** The ambiguous cells (`ambiguous`), or the cell of the contradiction with a mask of 0 (`contradiction`). */
    cause: RowColMask[]
}

/** The inequalities, as the cells store them: the sign on the right and below a cell. */
interface Inequalities {
    right: FutoshikiInequalityType[][]
    bottom: FutoshikiInequalityType[][]
}

/** One inequality between two cells, with the resolution state. */
interface FlatInequality {
    /** The cell that must hold the greater value. */
    greater: RowCol,
    /** The cell that must hold the smaller value. */
    smaller: RowCol,
    value: '<' | '>',
    /** True when both cells have a single value and the sign is respected: nothing left to do. */
    isResolved: boolean
}

/** Raised when a grid cannot be solved; `cause` is the cell where the contradiction was found. */
export class UnsolvableError extends Error {
    override message: string
    override cause: RowCol

    constructor(value: RowCol) {
        super()
        this.message = "Puzzle cannot be solved"
        this.cause = value
    }
}

/**
 * Futoshiki Solver - using bit masks and backtracking.
 *
 * The search is complete unless the options say otherwise: the answer says whether the puzzle has exactly one
 * solution, and `unique` is never true when the search stopped early (`guesses` off, or `maxGuesses` reached).
 *
 * @param puzzle - the puzzle to solve; it is never modified
 * @param config - the options of the search (see `FutoshikiConfig`): `subsets`, `guesses`, `maxGuesses`,
 * `trackDeductions`
 * @returns the answer of the solver: a solution, its uniqueness, where the puzzle is ambiguous, and the number
 * of guesses that the search needed
 */
export function solveFutoshiki(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>): SolverResult {
    return new FutoshikiSearch(puzzle, config).run()
}

/**
 * Rates a puzzle with the weakest solver that proves it unique:
 *
 * - 0: the basic logic is enough (singles, inequalities, hidden singles)
 * - 1: the logic needs the subsets
 * - 2 to 6: the search needs 1, 2, 3, 4, then 5 or more guesses (the level never goes above 6)
 *
 * It is the `difficultyRating` of one search, with the default options and no limit of guesses, so a hard 8x8 or
 * 9x9 puzzle can take a few seconds.
 *
 * @param puzzle - the puzzle to rate; it is never modified
 * @returns the level from 0 to 6, or `null` when the puzzle has no solution or several
 */
export function rateDifficulty(puzzle: FutoshikiPuzzle): number | null {
    return solveFutoshiki(puzzle).difficultyRating
}

/**
 * One search of the solutions of a puzzle.
 *
 * The candidates of each cell are a bit mask (bit `v` is set when the value `v` is still possible).
 * The grid is reduced by logic only (singles, inequalities, hidden singles, subsets), as long as
 * something changes. When stuck, the cell with the fewest candidates is guessed, and the other
 * values of this cell are kept on a stack to be tried later (backtracking).
 * The search stops at the second solution.
 *
 * With the option `trackDeductions`, the cells found by the logic are recorded, until the first guess: what is
 * found in a branch of a guess depends on that guess, so it is never recorded.
 */
class FutoshikiSearch {
    #size: number
    /** The displayed values of the puzzle (0 when hidden). */
    #grid: number[][]
    /** The signs of the puzzle, on the right and below the cells. */
    #inequalities: Inequalities
    /** The same signs as a list, with the greater and the smaller cell, to reduce them one by one. */
    #flatInequalities: FlatInequality[]

    /** The candidates of every cell, as bit masks. */
    #candidates: number[][] = []
    /** The cells that just got a single value, whose value is still to remove from their row and column. */
    #singlesStack: { row: number, col: number, value: number }[]
    /** The grids to try after a guess: the grid before the guess, with the cell and its remaining values. */
    #gridStack: { row: number, col: number, grid: number[][] }[] = []

    #counter: {
        /** The number of cells that have a single value in the current grid. */
        'singles': number,
        'hiddenSingle': number,
        'subsets': number,
        /** The number of guesses of the search. */
        'guesses': number
    }

    /** The cells found by the logic before the first guess (only with the option `trackDeductions`). */
    #deductions: SolverDeduction<FutoshikiDeductionTechnique>[] = []
    /** The technique that is running: it is the one recorded when a cell gets a single value. */
    #deductionTechnique: FutoshikiDeductionTechnique = 'single'

    #config: FutoshikiConfig

    /**
     * @param puzzle - the puzzle to solve
     * @param config - the options of the search; the missing ones take their default value
     */
    constructor(puzzle: FutoshikiPuzzle, config?: Partial<FutoshikiConfig>) {
        this.#size = puzzle.size
        this.#grid = puzzle.givens.map(row => [...row])
        this.#inequalities = puzzle.inequalities

        this.#flatInequalities = []
        forEach2D(this.#inequalities.right, (value, row, col) => {
            if (value !== null) {
                const greater = value === '>'
                    ? {row, col}
                    : {row, col: col + 1}
                const smaller = value === '>'
                    ? {row, col: col + 1}
                    : {row, col}
                this.#flatInequalities.push({value, greater, smaller, isResolved: false})
            }
        })
        forEach2D(this.#inequalities.bottom, (value, row, col) => {
            if (value !== null) {
                const greater = value === '>'
                    ? {row, col}
                    : {row: row + 1, col}
                const smaller = value === '>'
                    ? {row: row + 1, col}
                    : {row, col}
                this.#flatInequalities.push({value, greater, smaller, isResolved: false})
            }
        })
        this.#singlesStack = []

        this.#counter = {
            singles: 0,
            guesses: 0,
            subsets: 0,
            hiddenSingle: 0
        }

        this.#config = Object.assign(
            {}, {
                subsets: true,
                guesses: true,
                maxGuesses: Infinity,
                clueWeight: {
                    values: 3,
                    signs: 1
                },
                trackDeductions: false
            }, config
        )

    }

    // ---------------------------------------------------------------------------
    // Search
    // ---------------------------------------------------------------------------

    /**
     * Runs the search: reduces the grid by logic, guesses when stuck, and goes back to the
     * stacked grids until a second solution is found or nothing is left to try.
     * The search stops at once when `maxGuesses` is reached.
     *
     * @returns the answer of the solver
     */
    run(): SolverResult {
        this.#counter = {
            singles: 0,
            guesses: 0,
            subsets: 0,
            hiddenSingle: 0
        }

        /* Initialize the grid
        - if given is not 0 => set it
        - if given is 0 => add the full list of candidates.
        */
        this.#initGrid((row: number, col: number) => {
            return this.#grid[row][col] === 0
                ? bits.full(this.#size)
                : bits.bit(this.#grid[row][col])
        }, true)

        /**
         * Start the propagation and runs while no errors.
         */
        let solution: number[][] | undefined = undefined
        let solutionCount = 0
        let firstAmbiguousCells: RowColMask[] = []
        let aborted = false

        this.#deductions = []

        do {
            // On init, the gridStack is empty
            // Afterward, pop a new guessing grid, reducing the grid stack.
            if (this.#gridStack.length > 0) this.#popGrid()

            // Try to resolve the grid using orthogonal, inequalities and subsets
            // without guessing

            const validated = this.#validateGrid()

            if (validated.result === 'resolved') {
                // A solution exist
                solutionCount++

                if (solution === undefined) {
                    solution = createGrid(
                        this.#size,
                        (row, col) => bits.lowest(this.#candidates[row][col])
                    )
                }
            } else if (validated.result === 'ambiguous') {
                // Not everything is "single" => must do a new guess.

                // store the ambiguousCells (this is the very first time there are ambiguous cells)
                if (firstAmbiguousCells.length === 0) {
                    firstAmbiguousCells = validated.cause
                }

                if (this.#counter.guesses >= this.#config.maxGuesses) {
                    aborted = true
                    break
                }

                // apply guess
                this.#guessGrid()
            } else {
                // This solution is not working.
                if (this.#gridStack.length === 0 && solutionCount === 0) {
                    return {
                        unique: false,
                        unresolved: true,
                        solution: null,
                        deductions: this.#deductions,
                        ambiguousCells: validated.cause,
                        guesses: this.#counter.guesses,
                        difficultyRating: null
                    }
                }
            }

        } while (this.#gridStack.length > 0 && solutionCount < 2)


        if (aborted) {
            return {
                unique: false,
                unresolved: true,
                solution: null,
                deductions: this.#deductions,
                ambiguousCells: [],
                guesses: this.#counter.guesses,
                difficultyRating: null
            }
        }

        if (solutionCount === 1) {
            return {
                unique: true,
                unresolved: false,
                solution: solution!,
                deductions: this.#deductions,
                ambiguousCells: [],
                guesses: this.#counter.guesses,
                difficultyRating: this.#counter.guesses>=1
                    ? Math.min(this.#counter.guesses+1, 6)
                    : this.#counter.subsets>0 ? 1 : 0
            }
        }

        return {
            unique: false,
            unresolved: false,
            solution: solution!,
            deductions: this.#deductions,
            ambiguousCells: firstAmbiguousCells,
            guesses: this.#counter.guesses,
            difficultyRating: null
        }
    }

    /**
     * Applies the logic to the current grid, in this order and from the start again after
     * every change: singles, inequalities, hidden singles, subsets (if enabled).
     * It stops when nothing changes, or when the grid is resolved or contradictory.
     *
     * @returns the state of the grid (see `GridValidation`)
     */
    #validateGrid(): GridValidation {
        let changed = true

        try {
            while (changed) {
                // Set to not changed
                changed = false

                // for all singles, remove their value from each col/row.
                const singleChange = this.#cleanSingles()
                changed = changed || singleChange

                if (changed) continue

                const inequalitiesChange = this.#cleanInequalities()
                changed = changed || inequalitiesChange

                if (changed) continue

                const hiddenChange = this.#cleanHiddenSingles()
                changed = changed || hiddenChange

                if (changed) {
                    this.#counter.hiddenSingle++
                    continue
                }

                if (this.#isResolved()) {
                    return {
                        result: 'resolved',
                        cause: []
                    }
                }

                if (this.#config.subsets) {
                    const subsetChange = this.#cleanSubsets()
                    changed = changed || subsetChange

                    if (changed) {
                        this.#counter.subsets++
                        continue
                    }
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

    // ---------------------------------------------------------------------------
    // Logic
    // ---------------------------------------------------------------------------

    /**
     * Removes the value of every new single from the other cells of its row and its column.
     * The singles come from the stack, which is emptied.
     *
     * @returns true if a mask changed
     */
    #cleanSingles(): boolean {
        this.#deductionTechnique = 'single'
        let changed = false

        while (this.#singlesStack.length > 0) {
            const {row, col, value} = this.#singlesStack.pop()!

            // Got through each cell orthogonally and remove value from the mask
            forEachInOrthogonal(this.#candidates, row, col, (mask, row, col) => {
                if (bits.has(mask, value)) {
                    const maskChanged = this.#updateMask(row, col, bits.remove(mask, value))
                    changed = changed || maskChanged
                }
            })
        }

        return changed
    }

    /**
     * Reduces the candidates of the two cells of every inequality that is not resolved yet.
     *
     * @returns true if a mask changed
     */
    #cleanInequalities(): boolean {
        this.#deductionTechnique = 'inequality'
        let changed = false

        this.#flatInequalities
            .forEach(inequality => {
                if (inequality.isResolved) return

                const inequalityChange = this.#cleanInequality(inequality)
                changed = changed || inequalityChange
            })

        return changed
    }

    /**
     * Reduces the candidates of the two cells of an inequality: the greater cell loses the values
     * that are not above the smallest candidate of the smaller cell, and the smaller cell loses
     * the values that are not below the greatest candidate of the greater cell.
     *
     * @param inequality - the inequality; it is marked resolved when both cells have a single value
     * @returns true if a mask changed
     */
    #cleanInequality(inequality: FlatInequality): boolean {
        const {row: highestRow, col: highestCol} = inequality.greater
        const {row: lowestRow, col: lowestCol} = inequality.smaller

        let highestMask = this.#candidates[highestRow][highestCol]
        let lowestMask = this.#candidates[lowestRow][lowestCol]

        // Remove from the highestMask everything below or equal to the smaller value from lowestMask
        const smaller = bits.lowest(lowestMask)
        highestMask = bits.remove(highestMask, smaller)
        highestMask = bits.difference(highestMask, bits.below(smaller))

        // Remove from the lowestMask everything above or equal to the greatest value from highestMask
        const greater = bits.highest(highestMask)
        lowestMask = bits.remove(lowestMask, greater)
        lowestMask = bits.difference(lowestMask, bits.above(greater, this.#size))

        // Check if something has changed.
        let changed = false
        if (highestMask !== this.#candidates[highestRow][highestCol]) {
            const localChange = this.#updateMask(highestRow, highestCol, highestMask)
            changed = changed || localChange
        }
        if (lowestMask !== this.#candidates[lowestRow][lowestCol]) {
            const localChange = this.#updateMask(lowestRow, lowestCol, lowestMask)
            changed = changed || localChange
        }

        inequality.isResolved = bits.isSingle(highestMask) && bits.isSingle(lowestMask)

        return changed

    }

    /**
     * Looks for the hidden singles of every row and every column.
     *
     * @returns true if a mask changed
     */
    #cleanHiddenSingles(): boolean {
        this.#deductionTechnique = 'hidden single'
        let changed = false
        for (let i = 0; i < this.#size; i++) {
            // Row
            const rowChanged = this.#cleanHiddenSinglesDirection(i, 'row')
            changed = changed || rowChanged

            // Col
            const colChanged = this.#cleanHiddenSinglesDirection(i, 'col')
            changed = changed || colChanged
        }

        return changed
    }

    /**
     * Looks for the hidden singles of a row or a column: a value that only one cell of the line
     * can hold. That cell gets this value, even if it has other candidates.
     * A value that no cell can hold is a contradiction.
     *
     * @param lineIndex - the index of the row or of the column
     * @param direction - `row` or `col`
     * @returns true if a mask changed
     * @throws UnsolvableError if a value of the line is a candidate of no cell
     */
    #cleanHiddenSinglesDirection(lineIndex: number, direction: 'col' | 'row'): boolean {
        let changed = false
        let once = 0
        let twice = 0

        const forEachInLine = direction === 'col'
            ? forEachInColumn
            : forEachInRow

        forEachInLine(this.#candidates, lineIndex, (mask) => {
            twice = bits.union(twice, bits.intersection(once, mask))
            once = bits.union(once, mask)
        })

        if (bits.count(once) !== this.#size) throw new UnsolvableError({
            row: direction === 'col' ? 0 : lineIndex,
            col: direction === 'col' ? lineIndex : 0
        })

        let hiddenSingles = bits.difference(once, twice)

        while (hiddenSingles > 0) {
            const single = bits.lowest(hiddenSingles)
            hiddenSingles = bits.remove(hiddenSingles, single)

            forEachInLine(this.#candidates, lineIndex, (mask, row, col) => {
                if (bits.has(mask, single)) {
                    const localChange = this.#updateMask(row, col, bits.bit(single))
                    changed = changed || localChange
                }
            })
        }

        return changed
    }


    /**
     * Looks for the naked subsets of every row and every column.
     *
     * @returns true if a mask changed
     */
    #cleanSubsets(): boolean {
        this.#deductionTechnique = 'subset'
        let changed = false
        for (let i = 0; i < this.#size; i++) {
            const colChange = this.#cleanSubsetsDirection(i, 'col')
            const rowChange = this.#cleanSubsetsDirection(i, 'row')

            changed = changed || colChange || rowChange
        }

        return changed
    }

    /**
     * Looks for the naked subsets of a row or a column: n cells that share the same mask of n
     * candidates. These values can only be in these cells, so they are removed from the other cells.
     * More cells than candidates in the same mask is a contradiction.
     * The cells with a single value and the cells with every candidate are ignored.
     *
     * @param lineIndex - the index of the row or of the column
     * @param direction - `row` or `col`
     * @returns true if a mask changed
     * @throws UnsolvableError if more cells than candidates share the same mask
     */
    #cleanSubsetsDirection(lineIndex: number, direction: 'col' | 'row'): boolean {
        let changed = false

        // List of indices to handle in this "line" (row or col).
        let indices = bits.full(this.#size)

        const isCol = direction === 'col'

        while (indices > 0) {
            // Next cell to handle
            const bitIndex = bits.lowest(indices)
            indices = bits.remove(indices, bitIndex)

            const mask = isCol
                ? this.#getMaskAt(bitIndex - 1, lineIndex)
                : this.#getMaskAt(lineIndex, bitIndex - 1)
            if (bits.isSingle(mask) || bits.count(mask) === this.#size) continue

            // Search for other mask with the same value.
            let nextIndices = indices
            let sameMaskCount = 0

            while (nextIndices > 0) {
                const nextBitIndex = bits.lowest(nextIndices)
                nextIndices = bits.remove(nextIndices, nextBitIndex)
                const nextMask = isCol
                    ? this.#getMaskAt(nextBitIndex - 1, lineIndex)
                    : this.#getMaskAt(lineIndex, nextBitIndex - 1)

                if (bits.isSingle(nextMask) || bits.count(nextMask) === this.#size) {
                    // Remove from the indices as it's no need to check this one too.
                    indices = bits.remove(indices, nextBitIndex)
                    continue
                }

                if (nextMask === mask) {
                    // We have found similar mask
                    indices = bits.remove(indices, nextBitIndex)
                    sameMaskCount++
                }
            }

            if (sameMaskCount === 0) continue

            // Add the original cell to the counter.
            sameMaskCount++

            // Compare the masks.
            const maskCount = bits.count(mask)
            if (sameMaskCount > maskCount) {
                throw new UnsolvableError({
                    row: isCol ? bitIndex - 1 : lineIndex,
                    col: isCol ? lineIndex : bitIndex - 1
                })
            }

            // nothing to do - too many cells with the same values.
            if (sameMaskCount < maskCount) continue

            // sameMaskCount === maskCount => remove to every other cells this mask.
            let cleanIndices = bits.full(this.#size)
            while (cleanIndices > 0) {
                const lowestIndex = bits.lowest(cleanIndices)
                cleanIndices = bits.remove(cleanIndices, lowestIndex)

                const cleanMask = isCol
                    ? this.#getMaskAt(lowestIndex - 1, lineIndex)
                    : this.#getMaskAt(lineIndex, lowestIndex - 1)

                if (cleanMask !== mask) {
                    const maskChanged = this.#updateMask(
                        isCol ? lowestIndex - 1 : lineIndex,
                        isCol ? lineIndex : lowestIndex - 1,
                        bits.difference(cleanMask, mask))

                    changed = changed || maskChanged
                }
            }
        }

        return changed
    }

    // ---------------------------------------------------------------------------
    // Resolution check
    // ---------------------------------------------------------------------------

    /**
     * Checks that the grid is resolved: every cell has a single value and every sign is respected.
     * The rows and the columns need no check, as the singles have been removed from them.
     *
     * @returns true if the grid is resolved
     */
    #isResolved(): boolean {
        if (this.#counter.singles !== this.#size ** 2) return false

        return every2D(this.#candidates, (mask, row, col) => {
            if (!bits.isSingle(mask)) return false

            if (!this.#checkInequality(row, col, 'col')) return false

            if (!this.#checkInequality(row, col, 'row')) return false

            return true
        })
    }

    /**
     * Checks the sign between a cell and its bottom or right neighbour, when both have a single value.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param direction - `col` for the cell below, `row` for the cell on the right
     * @returns true if there is no sign, or if the sign is respected
     */
    #checkInequality(row: number, col: number, direction: 'col' | 'row'): boolean {
        const inequality = direction === 'col'
            ? this.#inequalities.bottom[row][col]
            : this.#inequalities.right[row][col]

        if (inequality === null) return true
        const sideRow = direction === 'col' ? row + 1 : row
        const sideCol = direction === 'col' ? col : col + 1

        const higher = inequality === '>'
            ? bits.lowest(this.#candidates[row][col])
            : bits.lowest(this.#candidates[sideRow][sideCol])

        const lower = inequality === '>'
            ? bits.lowest(this.#candidates[sideRow][sideCol])
            : bits.lowest(this.#candidates[row][col])

        return higher > lower
    }

    // ---------------------------------------------------------------------------
    // Guesses
    // ---------------------------------------------------------------------------

    /**
     * Prepares a guess: stacks the current grid with the cell that has the fewest candidates
     * (but more than one). The values of this cell are tried by `#popGrid`.
     * From now on, the deductions are no longer recorded: they would depend on the guess.
     */
    #guessGrid() {
        // Search for the cells with the smaller number of candidates (but not unique).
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
        this.#gridStack.push({row, col, grid})
    }

    /**
     * Restores the last stacked grid and tries the smallest remaining value of its cell.
     * The grid goes back on the stack while the cell still has values to try.
     */
    #popGrid() {
        if (this.#gridStack.length === 0) {
            // No grid anymore ! WHAT TO DO?
            return
        }

        // Get the new grid.
        const {row, col, grid} = this.#gridStack.pop()!

        // Copy the new grid.
        this.#initGrid((row, col) => grid[row][col], false)

        // The cell is the last one to manage.
        const lowest = bits.lowest(grid[row][col])
        if (!this.#updateMask(row, col, bits.bit(lowest))) {
            this.#singlesStack.push({row, col, value: lowest})
        }

        // Remove the smaller value from the "guess grid"
        grid[row][col] = bits.remove(grid[row][col], lowest)

        // There is still some more guess to do - add it again.
        if (grid[row][col] !== 0) {
            this.#gridStack.push({row, col, grid})
        }
    }

    // ---------------------------------------------------------------------------
    // Candidates
    // ---------------------------------------------------------------------------

    /**
     * Sets the candidates of every cell, and resets the singles (stack and counter) and
     * the resolution state of the inequalities. Used for the first grid and for every restored grid.
     *
     * @param callback - gives the mask of a cell
     * @param pushSingles - true to stack the cells that already have a single value
     */
    #initGrid(callback: (row: number, col: number) => number, pushSingles: boolean) {
        this.#singlesStack = []
        this.#counter.singles = 0

        // Initialize the candidates
        this.#candidates = createGrid(this.#size,
            (row, col) => {
                const mask = callback(row, col)
                if (mask !== 0 && bits.isSingle(mask)) {
                    this.#counter.singles++
                    if (pushSingles) {
                        this.#singlesStack.push({
                            row,
                            col,
                            value: bits.lowest(mask)
                        })
                    }
                }

                return mask
            }
        )

        // Initialize the inequalities
        this.#flatInequalities.forEach(item => {
            const highest = this.#candidates[item.greater.row][item.greater.col]
            const lowest = this.#candidates[item.smaller.row][item.smaller.col]

            item.isResolved = false
            if (bits.isSingle(lowest) && bits.isSingle(highest)) {
                item.isResolved = bits.lowest(highest) > bits.lowest(lowest)
            }
        })
    }

    /**
     * Reads the candidates of a cell.
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @returns the mask of the candidates
     */
    #getMaskAt(row: number, col: number): number {
        return this.#candidates[row][col]
    }

    /**
     * Replaces the candidates of a cell. A cell that gets a single value is stacked, and counted,
     * so that its value is removed from its row and its column. Before the first guess, it is also recorded
     * as a deduction (with the option `trackDeductions`).
     *
     * @param row - the row of the cell
     * @param col - the column of the cell
     * @param mask - the new mask of candidates
     * @returns true if the mask changed
     * @throws UnsolvableError if the mask is empty
     */
    #updateMask(row: number, col: number, mask: number): boolean {
        if (mask === 0) throw new UnsolvableError({row, col})
        if (mask === this.#candidates[row][col]) return false

        this.#candidates[row][col] = mask

        if (bits.isSingle(mask)) {
            const value = bits.lowest(mask)
            this.#singlesStack.push({row, col, value})
            this.#counter.singles++
            if (this.#config.trackDeductions && this.#counter.guesses === 0) {
                this.#deductions.push({row, col, value, technique: this.#deductionTechnique})
            }
        }

        return true
    }
}
