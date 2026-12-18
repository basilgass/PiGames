import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src/games/futoshiki/futoshiki"
import {FUTOSHIKI_PRESETS} from "../src/games/futoshiki/futoshiki.generator"
import {solveFutoshiki} from "../src/games/futoshiki/futoshiki.solver"
import {rateDifficulty} from "./helpers/rateDifficulty"
import type {FutoshikiConfig, FutoshikiPuzzle} from "../src/games/futoshiki/futoshiki.types"

/**
 * The recipe of a Web Worker (api.md) relies on the messages: a message is copied with the structured clone
 * algorithm, so what goes through must be plain data. A real Worker needs a browser: these tests play the two
 * sides of the recipe in one process, with `structuredClone` for every message.
 *
 *   main thread -> worker : {id, size, config}
 *   worker -> main thread : {id, puzzle} or {id, error}
 */

interface Request { id: number, size: number, config?: Partial<FutoshikiConfig> }
type Response = { id: number, puzzle: FutoshikiPuzzle } | { id: number, error: string }

/** What the worker does with a message: the same lines as in the recipe. */
function workerSide(message: Request): Response {
    const {id, size, config} = structuredClone(message)

    try {
        const puzzle = new Futoshiki().generate(size, config).toPuzzle()

        return structuredClone({id, puzzle})
    } catch (e) {
        return structuredClone({id, error: e instanceof Error ? e.message : String(e)})
    }
}

describe('Web Worker recipe - what goes through the messages', () => {
    test('the puzzle of a game is plain data: it survives a structured clone', () => {
        const puzzle = new Futoshiki().generate(6, {maxGuesses: 2}).toPuzzle()

        expect(structuredClone(puzzle)).toEqual(puzzle)
    })

    test('the main thread builds the same game from the puzzle that it receives', () => {
        const response = workerSide({id: 1, size: 6, config: {maxGuesses: 2}})
        if (!('puzzle' in response)) throw new Error('no puzzle')

        const game = new Futoshiki().fromPuzzle(response.puzzle)

        expect(game.toPuzzle()).toEqual(response.puzzle)
        expect(game.getSize()).toEqual({rows: 6, cols: 6})
        expect(solveFutoshiki(game.toPuzzle()).unique).toBe(true)
    })

    test('the options go through the message', () => {
        const config: Partial<FutoshikiConfig> = {maxGuesses: 20, clueWeight: {values: 2, signs: 1}}

        expect(structuredClone(config)).toEqual(config)
        expect(workerSide({id: 2, size: 5, config})).toHaveProperty('puzzle')
    })

    test.each(Object.keys(FUTOSHIKI_PRESETS) as (keyof typeof FUTOSHIKI_PRESETS)[])('the preset %s goes through the message', (name) => {
        const response = workerSide({id: 3, size: 5, config: FUTOSHIKI_PRESETS[name]})

        expect(response).toHaveProperty('puzzle')
    })

    test('the level of the puzzle is the same on both sides', () => {
        const response = workerSide({id: 4, size: 7, config: FUTOSHIKI_PRESETS.expert})
        if (!('puzzle' in response)) throw new Error('no puzzle')

        expect(new Futoshiki().fromPuzzle(response.puzzle).getDifficulty()).toBe(rateDifficulty(response.puzzle))
        expect(rateDifficulty(response.puzzle)).toBeGreaterThanOrEqual(2)
    })

    test('the answer carries the id of the request', () => {
        expect(workerSide({id: 42, size: 4}).id).toBe(42)
    })
})

describe('Web Worker recipe - errors', () => {
    test('an error of generate comes back as a message, not as an exception', () => {
        const response = workerSide({id: 5, size: 12})

        expect(response).toEqual({id: 5, error: expect.stringMatching(/size must be an integer between 3 and 9/)})
    })

    test('a wrong option comes back as a message too', () => {
        const response = workerSide({id: 6, size: 5, config: {minDifficulty: 9}})

        expect(response).toEqual({id: 6, error: expect.stringMatching(/difficulty must be/)})
    })

    test('a function in the options cannot go through a message', () => {
        const config = {onChange: () => 1} as unknown as Partial<FutoshikiConfig>

        expect(() => structuredClone({id: 7, size: 5, config})).toThrow()
    })
})
