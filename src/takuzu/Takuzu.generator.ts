import type {RowCol} from "../futoshiki/futoshiki.types"
import type {Difficulty} from "../pigame.types"
import {validateInteger, validateSize} from "../validate"
import type {Takuzu} from "./Takuzu"
import type {TakuzuConfig, TakuzuPuzzle} from "./Takuzu.types"
import {shuffleArray} from "../HelpersFunction"
import {solveTakuzu} from "./Takuzu.solver"
import {forEach2D} from "../grid"

interface GeneratorValueClue extends RowCol {
	type: 'value',
	value: number,
}

type GeneratorClue = GeneratorValueClue

const MAX_ATEMPTS = 300
const MAX_UNLOCK = 2000
export const TAKUZU_PRESETS: Record<Difficulty, Partial<TakuzuConfig>> = {
	easy: {guesses: false},
	medium: {guesses: false, bigHoles: true},
	hard: {guesses: true, bigHoles: true, maxGuesses: 2},
	expert: {guesses: true, maxGuesses: 4, minDifficulty: 2}
}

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

function buildClues(size: number): { grid: (number | null)[][], clues: GeneratorClue[] } {
	const grid = fillTakuzuAttempts(size)

	const clues: GeneratorClue[] = []

	forEach2D(grid, (value, row, col) => {
		clues.push({row, col, value, type: "value"})
	})

	return {grid, clues}
}

class RandomFillAttemps extends Error {

}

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

	function getCell(grid: number[][], row: number, col: number) {
		if (row < 0) return null
		if (col < 0) return null

		return grid[row][col]
	}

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