import type {Takuzu} from "./takuzu"
import type {TakuzuConfig, TakuzuPuzzle} from "./takuzu.types"
import {solveTakuzu} from "./takuzu.solver"
import type {Difficulty, RowCol} from "../../core/types/game.types"
import {validateInteger, validateSize} from "../../helpers/validate"
import {shuffleArray} from "../../helpers/HelpersFunction"
import {RandomFillAttemps} from "../../core/pigame.errors"
import {forEach2D, getCell} from "../../helpers/grid"

/** A clue of the puzzle: a displayed value, that the generator may hide. */
interface GeneratorValueClue extends RowCol {
	/** The kind of clue: always a value in Takuzu. */
	type: 'value',
	/** The value, 0 or 1. */
	value: number,
}

/** A clue of the puzzle. Takuzu has only the displayed values. */
type GeneratorClue = GeneratorValueClue

/** The dead ends that the filling of a grid accepts before it gives up and starts again with a new grid. */
const MAX_ATEMPTS = 300
/** The grids that the generator starts at most before it gives up. */
const MAX_UNLOCK = 2000
/**
 * Ready-made options for `Takuzu.generate(size, config)`, one for each difficulty. Each preset is a
 * `Partial<TakuzuConfig>`: give it as it is, or spread it to change one option.
 *
 * - `easy`: the default options
 * - `medium`: with the big holes
 * - `hard`: with the big holes, at most 2 guesses
 * - `expert`: at most 4 guesses, and a puzzle of level 2 at least
 */
export const TAKUZU_PRESETS: Record<Difficulty, Partial<TakuzuConfig>> = {
	easy: {},
	medium: {bigHoles: true},
	hard: {bigHoles: true, maxGuesses: 2},
	expert: {maxGuesses: 4, minDifficulty: 2}
}

/**
 * Generates a puzzle with exactly one solution (within the limit of guesses).
 *
 * A random complete grid is built and every value is displayed. The values are then shuffled and hidden one by
 * one: a value is put back when the solver can no longer prove that the solution is unique. With `minDifficulty`,
 * a puzzle rated below that level is dropped and a new one is made, up to `maxAttempts` attempts; when no attempt
 * reaches the level, the best one is given.
 *
 * @param takuzu - an empty game of the wanted size; it is used to build the puzzles
 * @param config - the options given to the solver and to the generator
 * @returns the generated puzzle
 * @throws RangeError if `minDifficulty` is not an integer from 0 to 6, or `maxAttempts` from 1 to 20
 */
export function generatorTakuzuPuzzle(takuzu: Takuzu, config?: Partial<TakuzuConfig>): TakuzuPuzzle {
	const difficulty = validateInteger(config?.minDifficulty ?? 0, 0, 6, 'difficulty')
	const maxAttempts = validateInteger(config?.maxAttempts ?? 10, 1, 20, 'attempts')

	let generated = generateOneTakuzuPuzzle(takuzu, config)
	let counter = 1

	let bestRating = generated.rating
	let bestPuzzle: TakuzuPuzzle = generated.puzzle

	while (generated.rating < difficulty) {
		if (counter >= maxAttempts) break

		generated = generateOneTakuzuPuzzle(takuzu, config)

		if (generated.rating > bestRating) {
			bestRating = generated.rating
			bestPuzzle = generated.puzzle
		}

		counter++
	}

	return bestPuzzle
}

/**
 * Generates one puzzle, and rates it.
 *
 * @param takuzu - an empty game of the wanted size
 * @param config - the options given to the solver
 * @returns the puzzle, and its rating (the one of the last search that proved the puzzle unique)
 */
function generateOneTakuzuPuzzle(takuzu: Takuzu, config?: Partial<TakuzuConfig>): {
	puzzle: TakuzuPuzzle,
	rating: number
} {
	const size = takuzu.size
	let rating = 0

	const {clues} = buildClues(size)

	clues.forEach(clue => {
		takuzu.setGiven(clue.row, clue.col, clue.value)
	})

	const shuffledClues = shuffleArray(clues)

	// Hide the clues one by one, and put a clue back when the solution is not unique anymore.
	shuffledClues.forEach((clue) => {
		const {row, col} = clue

		takuzu.setGiven(row, col, null)

		const result = solveTakuzu(takuzu.toPuzzle(), config)

		if (result.unique) {
			rating = result.difficultyRating ?? 0
		} else {
			// Restore the clue
			takuzu.setGiven(row, col, clue.value)
		}
	})


	return {puzzle: takuzu.toPuzzle(), rating}
}

/**
 * Builds a random complete grid, and the list of all its clues: every value.
 *
 * @param size - the size of the grid
 * @returns the complete grid and its clues
 */
function buildClues(size: number): { grid: (number | null)[][], clues: GeneratorClue[] } {
	const grid = fillTakuzuAttempts(size)

	const clues: GeneratorClue[] = []

	forEach2D(grid, (value, row, col) => {
		clues.push({row, col, value, type: "value"})
	})

	return {grid, clues}
}

/**
 * Fills a grid at random, and starts again when the filling goes into too many dead ends.
 *
 * @param size - the size of the grid: an even number from 4 to 20
 * @returns the complete grid
 * @throws Error if the size is odd, or if no grid could be built
 */
function fillTakuzuAttempts(size: number) {
	validateSize(size, 4, 20)

	if (size % 2 === 1) throw new Error('The size must be even.')

	let attempts = 0

	while (attempts < MAX_UNLOCK) {
		try {
			return fillTakuzuGrid(size)
		} catch (e) {
			if (e instanceof RandomFillAttemps) {
				attempts++
			} else throw e
		}
	}

	throw new Error('Unable to create a grid')
}

/**
 * Fills a grid with 0 and 1, cell by cell, going back at a dead end. A value can be written when its row and its
 * column still need it, when it makes no three equal values in a row, and when it does not make a row or a column
 * that already exists.
 *
 * @param size - the size of the grid
 * @returns the complete grid
 * @throws RandomFillAttemps if the search goes into too many dead ends
 */
function fillTakuzuGrid(size: number): number[][] {
	const grid: number[][] = Array.from({length: size},
		() => new Array<number>(size).fill(-1)
	)

	const rowCount = [
		new Array<number>(size).fill(size / 2),
		new Array<number>(size).fill(size / 2)
	]
	const colCount = [
		new Array<number>(size).fill(size / 2),
		new Array<number>(size).fill(size / 2)
	]

	function isValueAvailable(row: number, col: number, value: 0 | 1): boolean {
		if (rowCount[value][row] === 0 || colCount[value][col] === 0) return false

		const complement = (value + 1) % 2
		if (rowCount[complement][row] > 2 * (rowCount[value][row])) return false
		if (colCount[complement][col] > 2 * (colCount[value][col])) return false

		// Check the two cells above
		const above1 = getCell(grid, row - 1, col)
		const above2 = getCell(grid, row - 2, col)
		if (above1 === value && above2 === value) return false

		// Check the two cells on the left
		const left1 = getCell(grid, row, col - 1)
		const left2 = getCell(grid, row, col - 2)
		if (left1 === value && left2 === value) return false

		// if last col, check if each previous lines is not the same.
		if ((col === size - 1) && row > 0) {
			const ref = grid[row]
				.map((x, index) => index < size - 1 ? x : value)
				.join('')
			for (let i = 0; i < row; i++) {
				if (grid[i].join('') === ref) return false
			}
		}

		// if last line, check if each previous column is not the same.
		if ((row === size - 1) && col > 0) {
			const ref = grid
				.map((r, index) => index < size - 1 ? r[col] : value)
				.join('')
			for (let i = 0; i < col; i++) {
				if (grid.map(r => r[i]).join('') === ref) return false
			}
		}

		return true
	}

	let unluck = 0
	const place = (index: number): boolean => {
		if (index === size * size) return true

		const row = Math.floor(index / size)
		const col = index % size

		const available: number[] = []

		if (isValueAvailable(row, col, 0)) available.push(0)
		if (isValueAvailable(row, col, 1)) available.push(1)

		let candidates = shuffleArray(available)

		for (const v of candidates) {
			// mark the value as used and place it.
			rowCount[v][row]--
			colCount[v][col]--

			// Set the new value.
			grid[row][col] = v

			if (place(index + 1)) return true

			unluck++
			if (unluck > MAX_ATEMPTS) throw new RandomFillAttemps('')
			rowCount[v][row]++
			colCount[v][col]++
		}

		return false
	}

	place(0)

	return grid
}