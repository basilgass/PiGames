import {validateSize} from "../validate"
import {RandomFillAttempts} from "../../core/pigame.errors"
import {getCell} from "../grid"
import {shuffleArray} from "../HelpersFunction"

/** The dead ends that the filling of a grid accepts before it gives up and starts again with a new grid. */
const MAX_ATTEMPTS = 300
/** The grids that are started at most (each one after too many dead ends in the previous one) before giving up. */
const MAX_UNLOCK = 2000

/**
 * Fills a grid at random, and starts again when the filling goes into too many dead ends.
 *
 * @param size - the size of the grid: an even number from 4 to 20
 * @returns the complete grid
 * @throws RangeError if the size is not from 4 to 20
 * @throws Error if the size is odd, or if no grid could be built
 */
export function fillTakuzuGrid(size: number) {
	validateSize(size, 4, 20)

	if (size % 2 === 1) throw new Error('The size must be even.')

	let attempts = 0

	while (attempts < MAX_UNLOCK) {
		try {
			return fillTakuzuAttempt(size)
		} catch (e) {
			if (e instanceof RandomFillAttempts) {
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
 * @throws RandomFillAttempts if the search goes into too many dead ends
 */
function fillTakuzuAttempt(size: number): number[][] {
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

	// The dead ends met so far: the search gives up when there are more than MAX_ATTEMPTS.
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
			if (unluck > MAX_ATTEMPTS) throw new RandomFillAttempts('')
			rowCount[v][row]++
			colCount[v][col]++
		}

		return false
	}

	place(0)

	return grid
}