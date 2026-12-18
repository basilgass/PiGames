import {describe, expect, test} from 'vitest'
import {Tectonic} from "../src/games/tectonic/tectonic"
import {TECTONIC_PRESETS} from "../src/games/tectonic/tectonic.generator"
import type {TectonicConfig} from "../src/games/tectonic/tectonic.types"

/** A game that shows the options of the game that its generator would receive. */
class ConfigTectonic extends Tectonic {
    options(config: Partial<TectonicConfig>): Partial<TectonicConfig> {
        return this._validateExtraConfig(config)
    }
}

const options = (config: Partial<TectonicConfig>) => new ConfigTectonic().options(config)
const accepts = (config: Partial<TectonicConfig>) => new Tectonic().isValidConfig(config)

describe('Tectonic options - default values', () => {
    test('an empty set of options gives the defaults', () => {
        expect(options({})).toEqual({allowSingletons: true, maxRegionSize: 5})
    })

    test('a missing option takes its default value', () => {
        expect(options({allowSingletons: false}).maxRegionSize).toBe(5)
        expect(options({maxRegionSize: 4}).allowSingletons).toBe(true)
    })

    test('an option that is undefined takes its default value', () => {
        expect(options({allowSingletons: undefined, maxRegionSize: undefined})).toEqual({allowSingletons: true, maxRegionSize: 5})
    })

    test('the options of the solver and of the generator are not in the answer', () => {
        const result = options({maxGuesses: 3, minDifficulty: 2, maxRegionSize: 4})

        expect(result).not.toHaveProperty('maxGuesses')
        expect(result).not.toHaveProperty('minDifficulty')
    })

    test('the options that are given are not changed', () => {
        const config = {maxRegionSize: 4}

        options(config)

        expect(config).toEqual({maxRegionSize: 4})
    })
})

describe('Tectonic options - values that are given', () => {
    test('the size of a region is kept', () => {
        expect(options({maxRegionSize: 4}).maxRegionSize).toBe(4)
        expect(options({maxRegionSize: 8}).maxRegionSize).toBe(8)
    })

    test('allowSingletons is kept, true or false', () => {
        expect(options({allowSingletons: false}).allowSingletons).toBe(false)
        expect(options({allowSingletons: true}).allowSingletons).toBe(true)
    })

    test.each(['easy', 'medium', 'hard', 'expert'] as const)('the preset %s is accepted and kept', (name) => {
        const preset = TECTONIC_PRESETS[name]
        const result = options(preset)

        expect(result.maxRegionSize).toBe(preset.maxRegionSize)
        expect(result.allowSingletons).toBe(preset.allowSingletons)
        expect(accepts(preset)).toBe(true)
    })
})

describe('Tectonic options - values that are refused', () => {
    test.each([
        ['too small for any grid (3)', 3],
        ['too small for any grid (2)', 2],
        ['too small', 1],
        ['zero', 0],
        ['negative', -3],
        ['too big (10)', 10],
        ['too big', 11],
        ['not an integer', 3.5],
        ['NaN', NaN],
        ['Infinity', Infinity],
    ])('a size of region that is %s is refused', (_name, value) => {
        expect(() => options({maxRegionSize: value})).toThrow(RangeError)
        expect(accepts({maxRegionSize: value})).toBe(false)
    })

    test('the smallest and the biggest sizes of region are accepted', () => {
        expect(accepts({maxRegionSize: 4})).toBe(true)
        expect(accepts({maxRegionSize: 9})).toBe(true)
    })

    test('a size of region that is a text is refused', () => {
        expect(accepts({maxRegionSize: '4' as unknown as number})).toBe(false)
    })

    test.each([
        ['a text', 'yes'],
        ['a number', 1],
        ['null', null],
    ])('allowSingletons that is %s is refused', (_name, value) => {
        expect(() => options({allowSingletons: value as unknown as boolean})).toThrow()
        expect(accepts({allowSingletons: value as unknown as boolean})).toBe(false)
    })
})

describe('Tectonic options - checked with the options of every game', () => {
    test('no options is valid', () => {
        expect(new Tectonic().isValidConfig({})).toBe(true)
    })

    test('the options of the game and the common ones go together', () => {
        expect(accepts({maxRegionSize: 4, allowSingletons: false, maxGuesses: 2, minDifficulty: 2, maxAttempts: 3})).toBe(true)
    })

    test('a wrong option of the game is found even with right common options', () => {
        expect(accepts({maxRegionSize: 99, maxGuesses: 2})).toBe(false)
    })
})
