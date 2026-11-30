import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src/futoshiki/futoshiki"

/** The "same value in the row or the column" flag of every cell. */
const valueFlags = (futoshiki: Futoshiki): boolean[][] =>
    futoshiki.grid.map(line => line.map(cell => cell.contradiction.value))

/** True when no flag of any kind is raised in the grid. */
const noContradiction = (futoshiki: Futoshiki): boolean =>
    futoshiki.grid.flat().every(cell => !futoshiki.hasContradiction(cell))

/** A game of the given size with no given. */
const emptyGame = (size: number): Futoshiki => new Futoshiki().emptyGrid(size)

describe('validateCandidates - same value in a row or a column', () => {
    test('no contradiction on an empty grid', () => {
        const game = emptyGame(3)
        game.validateCandidates()

        expect(noContradiction(game)).toBe(true)
    })

    test('flags the two cells of a duplicated given in a row', () => {
        const game = emptyGame(3).setGiven(0, 0, 2).setGiven(0, 2, 2)
        game.validateCandidates()

        expect(valueFlags(game)).toEqual([
            [true, false, true],
            [false, false, false],
            [false, false, false]
        ])
    })

    test('flags the two cells of a duplicated given in a column', () => {
        const game = emptyGame(3).setGiven(0, 1, 3).setGiven(2, 1, 3)
        game.validateCandidates()

        expect(valueFlags(game)).toEqual([
            [false, true, false],
            [false, false, false],
            [false, true, false]
        ])
    })

    test('does not flag the same value in another row and another column', () => {
        const game = emptyGame(3).setGiven(0, 0, 1).setGiven(1, 1, 1)
        game.validateCandidates()

        expect(noContradiction(game)).toBe(true)
    })

    test('flags a candidate that has the value of a given in the same row', () => {
        const game = emptyGame(3).setGiven(1, 0, 2)
        game.grid[1][2].candidate = 2
        game.validateCandidates()

        expect(valueFlags(game)[1]).toEqual([true, false, true])
    })

    test('flags two candidates that have the same value in the same column', () => {
        const game = emptyGame(3)
        game.grid[0][0].candidate = 3
        game.grid[2][0].candidate = 3
        game.validateCandidates()

        expect(valueFlags(game)).toEqual([
            [true, false, false],
            [false, false, false],
            [true, false, false]
        ])
    })

    test('the given wins over the candidate of the same cell', () => {
        const game = emptyGame(3).setGiven(0, 0, 1)
        game.grid[0][0].candidate = 2
        game.grid[0][1].candidate = 2
        game.validateCandidates()

        // The cell (0, 0) shows 1, so its hidden candidate 2 is not in conflict with the 2 of (0, 1).
        expect(noContradiction(game)).toBe(true)
    })

    test('empty cells are never in conflict', () => {
        const game = emptyGame(4).setGiven(0, 0, 1)
        game.validateCandidates()

        expect(noContradiction(game)).toBe(true)
    })

    test('flags every cell of a value repeated three times in a row', () => {
        const game = emptyGame(4).setGiven(2, 0, 4).setGiven(2, 1, 4).setGiven(2, 3, 4)
        game.validateCandidates()

        expect(valueFlags(game)[2]).toEqual([true, true, false, true])
    })

    test('flags a cell in conflict both in its row and in its column', () => {
        const game = emptyGame(3).setGiven(1, 1, 2).setGiven(1, 2, 2).setGiven(2, 1, 2)
        game.validateCandidates()

        expect(valueFlags(game)).toEqual([
            [false, false, false],
            [false, true, true],
            [false, true, false]
        ])
    })

    test('a valid complete grid has no contradiction', () => {
        const game = emptyGame(3)
        const solution = [
            [1, 2, 3],
            [2, 3, 1],
            [3, 1, 2]
        ]
        solution.forEach((line, row) => line.forEach((value, col) => game.setGiven(row, col, value)))
        game.validateCandidates()

        expect(noContradiction(game)).toBe(true)
    })

    test('a second call clears the contradictions that disappeared', () => {
        const game = emptyGame(3).setGiven(0, 0, 2).setGiven(0, 2, 2)
        game.validateCandidates()
        expect(game.grid[0][0].contradiction.value).toBe(true)

        game.clearGiven(0, 2)
        game.validateCandidates()

        expect(noContradiction(game)).toBe(true)
    })

    test('does not change the values of the grid', () => {
        const game = emptyGame(3).setGiven(0, 0, 2).setGiven(0, 2, 2)
        const before = game.toPuzzle()
        game.validateCandidates()

        expect(game.toPuzzle()).toEqual(before)
    })
})

describe('validateCandidates - inequalities', () => {
    /** Two cells (0, 0) and (0, 1), linked by a sign on the right, and (1, 0) linked by a sign on the bottom. */
    const withRight = (sign: '<' | '>', left: number, right: number): Futoshiki =>
        emptyGame(3).setConstraint(0, 0, sign, 'right').setGiven(0, 0, left).setGiven(0, 1, right)

    const withBottom = (sign: '<' | '>', top: number, bottom: number): Futoshiki =>
        emptyGame(3).setConstraint(0, 0, sign, 'bottom').setGiven(0, 0, top).setGiven(1, 0, bottom)

    describe('on the right', () => {
        test.each([
            ['<', 1, 2],
            ['>', 2, 1]
        ] as const)('no contradiction when "%s" is respected (%i, %i)', (sign, left, right) => {
            const game = withRight(sign, left, right)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test.each([
            ['<', 2, 1],
            ['>', 1, 2]
        ] as const)('flags both cells when "%s" is violated (%i, %i)', (sign, left, right) => {
            const game = withRight(sign, left, right)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.right).toBe(true)
            expect(game.grid[0][1].contradiction.left).toBe(true)
            expect(game.hasContradiction(game.grid[0][0])).toBe(true)
            expect(game.hasContradiction(game.grid[0][1])).toBe(true)
        })

        test.each(['<', '>'] as const)('two equal values violate "%s"', (sign) => {
            const game = withRight(sign, 2, 2)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.right).toBe(true)
            expect(game.grid[0][1].contradiction.left).toBe(true)
        })

        test('raises only the flags of the two cells and of the right direction', () => {
            const game = withRight('<', 2, 1)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction).toEqual({value: false, right: true, left: false, bottom: false, top: false})
            expect(game.grid[0][1].contradiction).toEqual({value: false, right: false, left: true, bottom: false, top: false})
            expect(game.grid.flat().filter(cell => game.hasContradiction(cell))).toHaveLength(2)
        })
    })

    describe('on the bottom', () => {
        test.each([
            ['<', 1, 2],
            ['>', 2, 1]
        ] as const)('no contradiction when "%s" is respected (%i, %i)', (sign, top, bottom) => {
            const game = withBottom(sign, top, bottom)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test.each([
            ['<', 2, 1],
            ['>', 1, 2]
        ] as const)('flags both cells when "%s" is violated (%i, %i)', (sign, top, bottom) => {
            const game = withBottom(sign, top, bottom)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.bottom).toBe(true)
            expect(game.grid[1][0].contradiction.top).toBe(true)
            expect(game.hasContradiction(game.grid[0][0])).toBe(true)
            expect(game.hasContradiction(game.grid[1][0])).toBe(true)
        })

        test.each(['<', '>'] as const)('two equal values violate "%s"', (sign) => {
            const game = withBottom(sign, 2, 2)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.bottom).toBe(true)
            expect(game.grid[1][0].contradiction.top).toBe(true)
        })

        test('raises only the flags of the two cells and of the bottom direction', () => {
            const game = withBottom('<', 2, 1)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction).toEqual({value: false, right: false, left: false, bottom: true, top: false})
            expect(game.grid[1][0].contradiction).toEqual({value: false, right: false, left: false, bottom: false, top: true})
            expect(game.grid.flat().filter(cell => game.hasContradiction(cell))).toHaveLength(2)
        })
    })

    describe('when there is nothing to check', () => {
        test('no sign: values that would break a "<" are not a contradiction', () => {
            const game = emptyGame(3).setGiven(0, 0, 3).setGiven(0, 1, 1).setGiven(1, 0, 1)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('an empty neighbor on the right is never a contradiction', () => {
            const game = emptyGame(3).setConstraint(0, 0, '<', 'right').setGiven(0, 0, 3)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('an empty neighbor on the bottom is never a contradiction', () => {
            const game = emptyGame(3).setConstraint(0, 0, '<', 'bottom').setGiven(0, 0, 3)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('an empty cell with a sign towards a filled neighbor is never a contradiction', () => {
            const game = emptyGame(3).setConstraint(0, 0, '>', 'right').setGiven(0, 1, 3)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('an empty cell with a sign from a filled neighbor is never a contradiction', () => {
            const game = emptyGame(3).setConstraint(0, 0, '<', 'bottom').setGiven(0, 0, 3)
            game.validateCandidates()

            expect(game.grid[1][0].contradiction.top).toBe(false)
        })
    })

    describe('with candidates', () => {
        test('checks the candidates, not only the givens', () => {
            const game = emptyGame(3).setConstraint(0, 0, '<', 'right')
            game.grid[0][0].candidate = 3
            game.grid[0][1].candidate = 1
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.right).toBe(true)
            expect(game.grid[0][1].contradiction.left).toBe(true)
        })

        test('mixes a given and a candidate', () => {
            const game = emptyGame(3).setConstraint(0, 0, '>', 'bottom').setGiven(0, 0, 1)
            game.grid[1][0].candidate = 3
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.bottom).toBe(true)
            expect(game.grid[1][0].contradiction.top).toBe(true)
        })
    })

    describe('on several calls', () => {
        test('a second call clears the flags of a constraint that is now respected', () => {
            const game = withRight('<', 2, 1)
            game.validateCandidates()
            expect(game.hasContradiction(game.grid[0][1])).toBe(true)

            game.clearGiven(0, 1)
            game.setGiven(0, 1, 3)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('a second call clears the flags when a value is removed', () => {
            const game = withBottom('>', 1, 2)
            game.validateCandidates()
            expect(game.hasContradiction(game.grid[1][0])).toBe(true)

            game.clearGiven(1, 0)
            game.validateCandidates()

            expect(noContradiction(game)).toBe(true)
        })

        test('calling twice in a row gives the same flags', () => {
            const game = withRight('<', 2, 1)
            game.validateCandidates()
            const first = structuredClone(game.grid.map(line => line.map(cell => cell.contradiction)))
            game.validateCandidates()

            expect(game.grid.map(line => line.map(cell => cell.contradiction))).toEqual(first)
        })
    })

    describe('hasContradiction', () => {
        test('is false for a cell with no flag', () => {
            const game = emptyGame(3).setGiven(0, 0, 1)
            game.validateCandidates()

            expect(game.hasContradiction(game.grid[0][0])).toBe(false)
        })

        test('is true when only the value flag is raised', () => {
            const game = emptyGame(3).setGiven(0, 0, 1).setGiven(2, 0, 1)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.right).toBe(false)
            expect(game.hasContradiction(game.grid[0][0])).toBe(true)
        })

        test('is true when only an inequality flag is raised', () => {
            const game = withRight('<', 3, 2)
            game.validateCandidates()

            expect(game.grid[0][0].contradiction.value).toBe(false)
            expect(game.hasContradiction(game.grid[0][0])).toBe(true)
        })
    })
})
