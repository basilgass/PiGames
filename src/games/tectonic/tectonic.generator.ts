import type {Difficulty, GridSize, RowCol} from "../../core/types/game.types"
import type {TectonicConfig, TectonicPuzzle} from "./tectonic.types"
import {type GeneratorSolveResult, PuzzleGenerator} from "../../core/game.generator"
import {solveTectonic} from "./tectonic.solver"
import {createGrid, forEach2D} from "../../helpers/grid"
import {generateRegions} from "../../helpers/gridFillers/fillTectonic"

/** A clue of the puzzle: a displayed value, that the generator may hide. */
interface TectonicValueClue extends RowCol {
	/** The kind of clue: always a value in Tectonic. */
	type: 'value',
	/** The value, from 1 to the size of the biggest region. */
	value: number,
}

/** A clue of the puzzle. Tectonic has only the displayed values. */
type TectonicClue = TectonicValueClue

/**
 * Ready-made options for `Tectonic.generate(size, config)`, one for each difficulty. Each preset is a
 * `Partial<TectonicConfig>`: give it as it is, or spread it to change one option.
 *
 * - `easy`: the logic alone, with the simplest techniques only (`single` and `hidden single`); regions of one cell allowed
 * - `medium`: the logic alone, with every technique (the puzzles need `neighbour`); no region of one cell
 * - `hard`: at most 2 guesses; regions of one cell allowed
 * - `expert`: at most 4 guesses, and a puzzle of level 2 at least; no region of one cell
 *
 * Every preset has regions of 5 cells at most, because the size of the regions sets the number of displayed values much
 * more than the difficulty does: about 15 % of the cells with regions of 5 cells, 30 % with 6 and 60 % with 9. The
 * difficulty comes from what the solver is allowed to do (`maxGuesses` is a ceiling, and the game gives 20 when an option
 * says nothing: the first presets say 0 so that no puzzle needs a guess).
 */
export const TECTONIC_PRESETS: Record<Difficulty, Partial<TectonicConfig>> = {
	easy: {maxRegionSize: 5, allowSingletons: true, maxGuesses: 0, neighbours: false, subsets: false},
	medium: {maxRegionSize: 5, allowSingletons: false, maxGuesses: 0},
	hard: {maxRegionSize: 5, allowSingletons: true, maxGuesses: 2},
	expert: {maxRegionSize: 5, allowSingletons: false, maxGuesses: 4, minDifficulty: 2}
}

/** The most sets of regions that the generator draws to find one that has a solution: most of the sets have none. */
const MAX_BUILD_ATTEMPTS = 100

/** The limit of guesses of the search that fills a grid of regions with values: a grid that needs more is dropped. */
const FILL_MAX_GUESSES = 300

/**
 * Generates a puzzle with exactly one solution (within the limit of guesses).
 *
 * The regions are drawn first (see `generateRegions`), then a solution is searched for on the regions with no value
 * displayed, and the regions are drawn again when there is none: only one grid of regions out of several has a solution
 * (about one in ten, with regions of 5 cells at most on a grid of 12x12). Every value is then displayed, shuffled and
 * hidden one by one: a value is put back when the solver can no longer prove that the solution is unique. With
 * `minDifficulty`, a puzzle rated below that level is dropped and a new one is made, up to `maxAttempts` attempts; when
 * no attempt reaches the level, the best one is given.
 *
 * @param size - the number of rows and of columns of the grid (the game accepts 5 to 12 for each)
 * @param config - the options given to the solver and to the generator. A missing `maxRegionSize` is 5, and a missing
 * `allowSingletons` is true
 * @returns the generated puzzle
 * @throws RangeError if `minDifficulty` is not an integer from 0 to 6, or `maxAttempts` from 1 to 20
 * @throws Error if no grid of regions with a solution was found after 100 attempts
 */
export function generateTectonic(size: GridSize, config?: Partial<TectonicConfig>): TectonicPuzzle {
	return new TectonicGenerator().generate(size, config)
}

/**
 * The generator of Tectonic (see `PuzzleGenerator`). The working data are a `TectonicPuzzle`: hiding a clue writes
 * `null` in its `givens`. The order of the clues is uniform (the default of `_shuffle`).
 */
class TectonicGenerator extends PuzzleGenerator<TectonicClue, TectonicPuzzle, TectonicPuzzle, TectonicConfig> {
	/**
	 * Builds a random complete grid, and the clues: every value. The regions are drawn, then a solution is searched for
	 * (`#fillValues`), and a new set of regions is drawn when there is none.
	 *
	 * @param size - the number of rows and of columns of the grid
	 * @param config - the options of the generator: `maxRegionSize` (5 when it is missing) and `allowSingletons` (true)
	 * @returns the puzzle with every value displayed, and a clue for each cell
	 * @throws Error if no grid with a solution was found
	 */
	protected override _buildState(size: GridSize, config: Partial<TectonicConfig>): {
		state: TectonicPuzzle;
		clues: TectonicValueClue[]
	} {
		const state: TectonicPuzzle = {
			givens: createGrid(size, () => null),
			regions: createGrid(size, () => 0),
			rows: size.rows,
			cols: size.cols
		}

		const maxRegionSize = config.maxRegionSize ?? 5
		const allowSingletons = config.allowSingletons ?? true

		// Generate the regions
		let regions: number[][] | null = null
		let givens: number[][] | null = null
		let regionsGeneratorCounter = 0
		while (regionsGeneratorCounter < MAX_BUILD_ATTEMPTS) {
			regionsGeneratorCounter++
			regions = generateRegions(size, maxRegionSize, allowSingletons)

			if (regions === null) continue
			givens = this.#fillValues(size, regions)

			if (givens !== null) break
		}

		// No puzzle generated
		if (regions === null || givens === null) throw new Error("Cannot generate puzzle.")

		// puzzle is generated -> store regions and givens..
		state.regions = regions
		state.givens = givens

		// The clues are the state.givens value.
		const clues: TectonicClue[] = []
		forEach2D(state.givens, (value, row, col) => {
			clues.push({row, col, type: 'value', value: value!}) // value cannot be null by construction
		})

		return {clues, state}
	}

	/** Hides a value. */
	protected override _hide(state: TectonicPuzzle, clue: TectonicValueClue): void {
		const {row, col} = clue
		// Remove the clue from the puzzle
		if (clue.type === 'value') state.givens[row][col] = null
	}

	/** Puts a value back. */
	protected override _restore(state: TectonicPuzzle, clue: TectonicValueClue): void {
		const {row, col} = clue
		// Put the clue back in the puzzle
		if (clue.type === 'value') state.givens[row][col] = clue.value
	}

	/** Solves the puzzle with `solveTectonic`, which neither changes the puzzle nor keeps it. */
	protected override _solve(puzzle: TectonicPuzzle, config: Partial<TectonicConfig>): GeneratorSolveResult {
		return solveTectonic(puzzle, config)
	}

	/**
	 * Searches a solution for some regions, with no value displayed. The search has its own limit of guesses
	 * (`FILL_MAX_GUESSES`) and none of the options of the caller: `maxGuesses` of the caller bounds the proof that a
	 * puzzle is unique, and a search for a solution would nearly never succeed with it (0 or 2 guesses on an empty grid).
	 *
	 * @param size - the number of rows and of columns of the grid
	 * @param regions - the region of every cell
	 * @returns a solution (the first one that the search finds), or `null` when the regions have none or when the search
	 * is too long
	 */
	#fillValues(size: GridSize, regions: number[][]): number[][] | null {
		const config: Partial<TectonicConfig> = {maxGuesses: FILL_MAX_GUESSES}

		const solve = solveTectonic({
			rows: size.rows, cols: size.cols,
			givens: createGrid(size, () => null),
			regions
		}, config)

		return solve.solution
	}
}
