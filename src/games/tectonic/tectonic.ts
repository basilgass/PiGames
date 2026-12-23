import {GameFacade} from "../../core/game.facade"
import type {SolverConfig} from "../../core/types/game.types"
import type {SolverResult} from "../../core/types/solver.types"
import type {
	TectonicCell,
	TectonicConfig,
	TectonicDeductionTechnique,
	TectonicPuzzle,
	TectonicSpec
} from "./tectonic.types"
import {generateTectonic} from "./tectonic.generator"
import {forEach2D, getConnectedCells, getNeighboursMask, isGridOfSize, map2D} from "../../helpers/grid"
import {solveTectonic} from "./tectonic.solver"
import {areRegionsConnected, getAdjacentRegions, getRegionSizes} from "./tectonic.helpers"
import {withPosition} from "../../core/game.errors"
import {validateInteger} from "../../helpers/validate"
import {bits} from "../../helpers/bits"

/**
 * A Tectonic game: a grid cut into regions, where every region of `n` cells holds the values 1 to `n` once, and no two
 * cells that touch (by a side or by a corner) hold the same value.
 *
 * The grid has from 5 to 12 rows and from 5 to 12 columns, and the two can differ. A region is in one piece, has any size
 * from 1 cell, and is numbered from 1 without gap. The values go from 1 to the number of cells of the biggest region, in
 * any cell: a value that is too big for its own region is a mistake that the player can make, and that
 * `validateUserValues` shows. A displayed value must fit its region. `null` is an empty cell, and the notes of a cell are
 * a mask of values.
 *
 * The state, the history, the events, the snapshots, the validation, the hints and the notes come from `GameFacade`: see
 * the documentation of `Futoshiki`, which works the same way. This class adds the rules of Tectonic.
 */
export class Tectonic extends GameFacade<TectonicSpec> {

	/** The smallest number of rows, and of columns, of a grid. */
	protected override _minSize = 5
	/** The greatest number of rows, and of columns, of a grid. */
	protected override _maxSize = 12

	// ---------------------------------------------------------------------------
	// Reading the grid
	// ---------------------------------------------------------------------------

	/**
	 * Gives the region of every cell.
	 *
	 * @returns a new grid of region numbers, by row then by column: changing it does not change the game
	 */
	getRegions(): number[][] {
		return map2D(this._cells, cell => cell.region)
	}

	/**
	 * Gives a color to every region, so that two regions that touch by a side never have the same color: a number from 0
	 * to 3. Four colors are always enough for a flat map, and three are not (a region that is surrounded by five regions
	 * that touch one after the other needs a fourth one). It is meant for an interface that draws the regions apart.
	 *
	 * The regions are colored by a search with backtracking: the region that has the fewest colors still free comes first,
	 * and the search goes back when a region has no color left. The answer is always the same for the same regions.
	 *
	 * @returns the color of every region, by region number, as a new map: changing it does not change the game
	 */
	getRegionsColor(): Map<number, number> {
		// The four color theorem: a flat map needs four colors at most, so two adjacent regions never share a color.
		const maskByRegion = new Map<number, number>()
		const colorByRegion = new Map<number, number>()
		const regions = this.getRegions()
		const adjacentRegionsByRegion = new Map<number, number[]>()

		forEach2D(regions, region => {
			if (adjacentRegionsByRegion.has(region)) return
			adjacentRegionsByRegion.set(region, getAdjacentRegions(regions, region))
			maskByRegion.set(region, bits.fromValues([0, 1, 2, 3]))
		})

		const setColor = () => {
			// get the region with the less available colors
			let bestMask = 0
			let bestRegion = 0

			for (const [region, mask] of maskByRegion) {
				if(colorByRegion.has(region)) continue
				if(mask === 0) return false
				if(bestMask===0) {
					bestMask = mask
					bestRegion = region
				}

				if(bits.count(mask)<bits.count(bestMask)){
					bestMask = mask
					bestRegion = region
				}
			}

			// All region has a color!
			if(bestRegion===0) return true

			for(const color of bits.values(bestMask)){
				maskByRegion.set(bestRegion, bits.remove(bestMask, color))
				colorByRegion.set(bestRegion, color)

				// Remove the color to all adjacent masks.
				const prevMasks = new Map<number, number>()
				adjacentRegionsByRegion.get(bestRegion)?.forEach(adj => {
					prevMasks.set(adj, maskByRegion.get(adj)!)
					const m = maskByRegion.get(adj)!
					if (m === 0) return
					maskByRegion.set(adj, bits.remove(m, color))
				})

				if(setColor()) return true

				// Restore the color mask
				maskByRegion.set(bestRegion, bestMask)
				colorByRegion.delete(bestRegion)

				// Give back the masks of the adjacent regions, as they were before this color.
				adjacentRegionsByRegion.get(bestRegion)?.forEach(adj => {
					maskByRegion.set(adj, prevMasks.get(adj)!)
				})
			}

			return false
		}

		setColor()


		return colorByRegion
	}

	// ---------------------------------------------------------------------------
	// Validation
	// ---------------------------------------------------------------------------

	/**
	 * Validates the values given by the player: the contradictions of every cell are reset, then flagged again when a rule
	 * is broken:
	 * - `value`: the value is above the number of cells of the region of the cell;
	 * - `region`: the value is twice in the region;
	 * - `neighbour`: the value is on a cell that touches the cell, by a side or by a corner.
	 *
	 * Every cell that is part of a conflict is flagged, the displayed ones too. Only the cells that have a value are
	 * checked, and the solution is not used.
	 *
	 * @returns the cells that have a contradiction, row by row
	 */
	override validateUserValues(): TectonicCell[] {
		// 1. Reset all contradiction
		forEach2D(this._cells, cell => {
			cell.contradiction.region = false
			cell.contradiction.neighbour = false
			cell.contradiction.value = false
		})

		const regions = this.getRegions()
		const regionValues = new Map<number, number[]>()
		const sizes = getRegionSizes(regions)

		// 2. The values of every region
		forEach2D(this._cells, (cell, row, col) => {
			const region = cell.region

			if (regionValues.has(region)) return

			const connected = getConnectedCells(regions, row, col)

			const values = connected.map(
				xy => this.getCellValue(this._cells[xy.row][xy.col]))
				.filter(v => v !== null
				)

			regionValues.set(region, values)
		})

		// 3. For each region, the values that it holds more than once
		const doubleRegion = new Map<number, number>()
		for (const [region, values] of regionValues) {
			let single = 0
			let double = 0

			for (const v of values) {
				if (bits.has(single, v)) double = bits.add(double, v)
				else single = bits.add(single, v)
			}

			doubleRegion.set(region, double)
		}

		// 4. The three rules, for every cell that has a value
		forEach2D(this._cells, (cell, row, col) => {
			const v = this.getCellValue(cell)
			if (v === null) return

			// Check for the size
			const size = sizes.get(cell.region)!
			if (v > size) cell.contradiction.value = true

			// Check for double
			const double = doubleRegion.get(cell.region)!
			if (bits.has(double, v)) cell.contradiction.region = true

			// Check for neighbours.
			const mask = getNeighboursMask(
				this._cells,
				row, col,
				cell => this.getCellValue(cell),
				true
			)
			if (bits.has(mask, v)) cell.contradiction.neighbour = true
		})

		return this.getContradictionCells()
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): the cells and the data
	// ---------------------------------------------------------------------------

	/** Hook: an empty cell, in the region 1 (until a puzzle gives its regions), with three kinds of contradiction. */
	protected override _createCell(row: number, col: number): TectonicCell {
		return {
			row, col, given: null,
			region: 1,
			userValue: null,
			userCandidates: 0,
			contradiction: {
				value: false,
				neighbour: false,
				region: false
			}
		}
	}

	/**
	 * Hook: a value of Tectonic goes from 1 to the number of cells of the biggest region, in any cell. A value that is
	 * too big for the region of its own cell is not refused here: it is a mistake of the player, flagged by
	 * `validateUserValues`. A displayed value that is too big for its region is refused with the puzzle
	 * (`_validateExtraPuzzle`).
	 *
	 * @param value - the value
	 * @param _row - not used
	 * @param _col - not used
	 * @param puzzle - the puzzle that is being checked, or `undefined` for the grid of the game
	 * @returns true if the value is from 1 to the size of the biggest region
	 */
	protected override _validatePuzzleValue(value: number, _row: number, _col: number, puzzle?: TectonicPuzzle | undefined): boolean {
		const sizes = getRegionSizes(puzzle?.regions ?? map2D(this._cells, cell => cell.region))
		const maxSize = Math.max(...sizes.values())
		return value >= 1 && value <= maxSize
	}

	/**
	 * Hook: checks the regions of a puzzle, in this order: the regions are a grid of the size of the puzzle, each
	 * region number is an integer from 1, the numbers go from 1 to the number of regions with no gap, each region is in
	 * one piece (cells that touch by a side), and every displayed value is not above the size of its region. A region has
	 * any size from 1 cell.
	 *
	 * @param puzzle - the puzzle
	 * @throws Error if the regions are not valid; the message tells what is wrong (a displayed value gives its line and its
	 * column, starting at 1)
	 */
	protected override _validateExtraPuzzle(puzzle: TectonicPuzzle): void {
		// The shape comes first: the helpers below read the grid as it comes, and the values of the cells are
		// checked (`_validatePuzzleValue`) before this method, with regions that may not have this shape yet.
		if (!isGridOfSize(puzzle.regions, puzzle.rows, puzzle.cols)) throw new Error(`Region grid must be of size ${puzzle.rows}x${puzzle.cols}`)

		const sizes = getRegionSizes(puzzle.regions)

		// Each region id must be an integer, 1 or greater. A region has no maximum size, and a region of one cell is valid.
		const ids: number[] = []
		for (const id of sizes.keys()) {
			if (!Number.isSafeInteger(id)) throw new Error("Region id must be an integer")
			if (id < 1) throw new Error("Region id must be greater or equal to 1")
			ids.push(id)
		}

		// The ids must be 1...N, with no gap: sorted as numbers, the id at the place i must be i.
		ids.sort((a, b) => a - b)

		for (let i = 1; i <= ids.length; i++) {
			if (i !== ids[i - 1]) throw new Error("Region ids must be contiguous, from 1 to the number of regions.")
		}

		// Last: it needs a grid of the right shape, and the regions are known to be valid.
		const {disconnected} = areRegionsConnected(puzzle.regions)
		if (disconnected.length > 0) throw new Error(`Some regions (${disconnected.join(', ')}) are not connected`)

		// Validate the values.
		forEach2D(puzzle.givens, (value, row, col) => {
			if (value === null) return

			withPosition(row, col, () => {
				const size = sizes.get(puzzle.regions[row][col])!
				if (value > size) {
					throw new RangeError(`given must be from 1 to ${size}`)
				}
			})

		})
	}

	/**
	 * Hook: the regions of the puzzle, read from the cells.
	 *
	 * @returns the regions, by row then by column, as a new grid
	 */
	protected override _extraPuzzle(): Omit<TectonicPuzzle, "givens" | "rows" | "cols"> {
		return {regions: map2D(this._cells, cell => cell.region)}
	}

	/**
	 * Hook: writes in the cells the regions of the puzzle. The grid is new, with the rows and columns of the puzzle, and
	 * the puzzle has been checked.
	 *
	 * @param puzzle - the puzzle
	 */
	protected override _loadExtraPuzzle(puzzle: TectonicPuzzle) {
		forEach2D(puzzle.regions, (region, row, col) => this._cells[row][col].region = region)
	}

	/**
	 * Hook: checks the options of Tectonic and gives them with their default values.
	 *
	 * - `allowSingletons`: a region can have one cell; `true` by default
	 * - `maxRegionSize`: the greatest size of a region, from 5 to 9; 5 by default. Four cells that touch each other need
	 * four different values, so with regions of 4 cells at most almost every region must have 4 cells, and the generator
	 * almost never finds a grid.
	 * - `neighbours`: the solver uses the technique `neighbour`; `true` by default
	 * - `subsets`: the solver uses the technique `subset`; `true` by default
	 *
	 * @param config - the options given by the caller
	 * @returns the options of the game, complete
	 * @throws Error if `allowSingletons`, `neighbours` or `subsets` is not a boolean
	 * @throws RangeError if `maxRegionSize` is not an integer from 5 to 9
	 */
	protected override _validateExtraConfig(config: Partial<TectonicConfig>): Partial<TectonicConfig> {
		const cfg: Partial<TectonicConfig> = {
			allowSingletons: true,
			subsets: true,
			neighbours: true,
			maxRegionSize: 5
		}

		if (config.subsets !== undefined) {
			if (typeof config.subsets === 'boolean') cfg.subsets = config.subsets
			else throw new Error('config.subsets must be a boolean')
		}

		if (config.neighbours !== undefined) {
			if (typeof config.neighbours === 'boolean') cfg.neighbours = config.neighbours
			else throw new Error('config.neighbours must be a boolean')
		}

		if (config.allowSingletons !== undefined) {
			if (typeof config.allowSingletons === 'boolean') cfg.allowSingletons = config.allowSingletons
			else throw new Error('config.allowSingletons must be a boolean')
		}

		if (config.maxRegionSize !== undefined) {
			cfg.maxRegionSize = validateInteger(config.maxRegionSize, 5, 9, 'maxRegionSize')
		}

		return cfg
	}

	// ---------------------------------------------------------------------------
	// The rules of the game (hooks of GameFacade): text, solver and generator
	// ---------------------------------------------------------------------------

	/**
	 * Hook: reads the text of `parse`: one line for each row, one `value/region` group for each cell, separated by `,`.
	 * The value is a number, or `_` for an empty cell, and the region is a number from 1; both are required, with no space.
	 *
	 * 3/1,_/1,_/2
	 * _/3,2/2,_/2
	 *
	 * The game is not changed, and the size and the rules of the regions are checked after, with the puzzle
	 * (`_validateExtraPuzzle`).
	 *
	 * @param text - the text: the same number of groups on every line
	 * @returns the puzzle
	 * @throws Error if a line does not have as many groups as the first one (the message gives the line, starting at 1),
	 * or if a value or a region is not valid (the message gives the line and the column, starting at 1, and `cause`
	 * the original error)
	 */
	protected override _parseText(text: string): TectonicPuzzle {
		const lines = text.split(/\r?\n/)

		const rows = lines.length

		// Check it's rectangular
		let cols = 0
		lines.forEach((line, i) => {
			if (cols === 0) cols = line.split(',').length

			if (line.split(',').length !== cols) throw new Error(`Line ${i + 1} must have ${cols} value/region groups.`)
		})

		const givens = lines
			.map((line, row) => line.split(',')
				.map((x, col) => {
					return withPosition(row, col, () => {
						const [value] = x.split('/')

						if (value === '_') return null

						const n = +value
						if (!Number.isSafeInteger(n) || n < 1) throw new RangeError(`Invalid value: ${value}`)

						return n
					})

				})
			)

		const regions = lines
			.map((line, row) => line.split(',')
				.map((x, col) => {
					return withPosition(row, col, () => {
						const [, region] = x.split('/')

						if (region === undefined || region === "") throw new Error("Each group must have a region with an id")
						return this._validateRegion(+region)
					})
				})
			)


		return {rows, cols, givens, regions}
	}

	/**
	 * Checks a region number read from a text.
	 *
	 * @param region - the number
	 * @returns the number
	 * @throws RangeError if it is not an integer, or if it is below 1
	 */
	protected _validateRegion(region: number): number {
		if (!Number.isSafeInteger(region)) throw new RangeError('A region must be an integer')
		if (region < 1) throw new RangeError('A region must be greater or equal to 1')

		return region
	}

	/**
	 * Hook: writes the puzzle as a text, in the format that `_parseText` reads: one line for each row, one `value/region`
	 * group for each cell (`_` for a hidden value), separated by `,`. The values of the player are not written.
	 *
	 * @returns the text
	 */
	protected override _toShare(): string {
		return this._cells.map(lines => {
			return lines.map(cell => `${cell.given === null ? '_' : cell.given}/${cell.region}`).join(',')
		}).join('\n')
	}

	/**
	 * Hook: the solver of Tectonic (see `solveTectonic`).
	 *
	 * @param puzzle - the puzzle to solve
	 * @param config - the options of the solver
	 * @returns the answer of the solver
	 */
	protected override _solveGame(puzzle: TectonicPuzzle, config: Partial<SolverConfig>): SolverResult<TectonicDeductionTechnique> {
		return solveTectonic(puzzle, config)
	}

	/**
	 * Hook: the generator of Tectonic.
	 *
	 * @param config - the options of the game, complete
	 * @returns the puzzle
	 */
	protected override _generatePuzzle(config: TectonicConfig): TectonicPuzzle {
		return generateTectonic(this._size, config)
	}
}
