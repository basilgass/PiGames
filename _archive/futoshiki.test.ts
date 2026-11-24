import {describe, expect, test} from 'vitest'
import {Futoshiki} from "../src";
import {FutoshikiSolver} from "../src/futoshiki/FutoshikiSolver";

function valid3x3() {
	const F = new Futoshiki(3)
	F.setValue(0, 0, 3)
	F.setValue(1, 1, 2)
	F.setValue(2, 1, 3)

	F.setConstraint(0, 1, '<', 1, 1)
	F.setConstraint(2, 1, '<', 2, 0)

	return F
}

describe('Futoshiki', function () {
	test('should set a cell value', function () {
		const F = new Futoshiki(5)
		F.setValue(0, 0, 3)

		expect(F.size).toBe(5)
		expect(F.cells['0,0'].value).toBe(3)

		// Should throw an error if the value is not in the range
		expect(() => F.setValue(0, 0, 6)).toThrow()
	})

	test('should set a cell constraint', function () {
		const F = new Futoshiki(5)
		F.setConstraint(0, 0, '<', 0, 1)

		expect(F.cells[`0,0`].lesserThan).toContain(`0,1`)

		// Should throw an error if the value is not in the range
		expect(() => F.setConstraint(0, 0, '<', 0, 6)).toThrowError()

		// Should throw an error if the cells are not adjacent
		expect(() => F.setConstraint(0, 0, '>', 0, 2)).toThrowError()
	})

	test('should output a Futoshiki as a string', function () {
		const F = valid3x3()

		expect(F.toInputString()).toBe(`3 _ _
    v
_<2 3
*****
_ _ _`.replace(/\*/g, ' '))
	})

	test('should set the possible values in a 3x3 Futoshiki', function () {
		const F = new FutoshikiSolver(valid3x3())


		// Basic reduction
		F.setPossibleValues()
		F.filterValuesByRowAndColumm()

		expect(F.futoshiki.cells['0,2'].value).toEqual(2)
		expect(F.futoshiki.getState()).toBe(true)
	})

	test('should set a unique value in a row or column', function () {
		const F = new Futoshiki(4)

		F.setValue(0, 0, 3)
		F.setValue(1, 1, 3)
		F.setValue(3, 2, 3)

		const S = new FutoshikiSolver(F)
		S.setPossibleValues()
		S.filterValuesByRowAndColumm()
		S.filterUniquePossibility()

		expect(S.futoshiki.cells['2,3'].value).toEqual(3)
	})

	test('should determine if a puzzle is solved', function () {
		const F = new Futoshiki(3)
		const S = new FutoshikiSolver(F)
		F.setValue(0, 0, 3)
		F.setValue(1, 0, 2)
		F.setValue(2, 0, 1)
		F.setValue(0, 1, 2)
		F.setValue(1, 1, 1)
		F.setValue(2, 1, 3)
		F.setValue(0, 2, 1)
		F.setValue(1, 2, 3)
		expect(S.futoshiki.getState()).toBe(false)

		F.setValue(2, 2, 2)
		expect(S.futoshiki.getState()).toBe(true)
	})

	test('should reduce the values based on a chain of constraints', function () {
		const F = new Futoshiki(4)
		const S = new FutoshikiSolver(F)

		F.setValue(2, 0, 2)
		F.setConstraint(0, 0, '>', 1, 0)
		F.setConstraint(1, 0, '>', 2, 0)
		F.setConstraint(2, 0, '>', 2, 1)


		S.setPossibleValues()
		S.filterValuesByRowAndColumm()

		S.filterChains()

		expect(F.cells['0,0'].values).toHaveLength(2)
		expect(F.cells['0,0'].values).toContain(3)
		expect(F.cells['0,0'].values).toContain(4)

		S.filterChains()

		expect(F.cells['0,0'].value).toBe(4)
		expect(F.cells['1,0'].value).toBe(3)
		expect(F.cells['2,0'].value).toBe(2)
		expect(F.cells['2,1'].value).toBe(1)

	})

	test('should filter pairs in cells', function () {
		const F = new Futoshiki(4)
		const S = new FutoshikiSolver(F)

		S.setPossibleValues()
		F.cells['0,0'].values = [1, 2]
		F.cells['0,1'].values = [1, 2]

		S.filterPairs()
		expect(F.cells['0,0'].values).toEqual([1, 2])
		expect(F.cells['0,1'].values).toEqual([1, 2])
		expect(F.cells['0,2'].values).toEqual([3, 4])
		expect(F.cells['0,2'].values).not.toEqual([1, 2, 3, 4])
		expect(F.cells['0,3'].values).toEqual([3, 4])
	})

	test('should clone a Futoshiki', function (){
		const F = valid3x3()
		const cloned = F.clone()
		const key = '2,0'
		cloned.setValue(2,0,3)
		expect(F.cells[key].value).toBeNull
		expect(cloned.cells[key].value).toBe(3)

		expect(cloned.cells[key].greaterThan).toEqual(F.cells[key].greaterThan)
		expect(cloned.cells[key].lesserThan).toEqual(F.cells[key].lesserThan)
	})
})

// describe.skip('Futoshiki parser', function () {
// 	test('should parse and output a simple Furoshiki', function () {
// 		const str = `_<2 _
// ^ ^ v
// _ 3>_
//     ^
// 3 1 _`
//
// 		/*
// 		1<2<3
// 		^ ^ v
// 		2<3>1
// 		^ v ^
// 		3>1>2
// 		 */
// 		const F = new Futoshiki(3)
// 		F.parse(str)
//
// 		expect(F.cells[0][0].value).toBe(null)
// 		expect(F.cells[0][1].value).toBe(2)
//
// 		expect(F.row(1).map(c => c.value === null ? "_" : c.value)).toEqual(["_", 3, "_"])
//
// 		expect(F.column(0).map(c => c.value === null ? "_" : c.value)).toEqual(["_", "_", 3])
//
// 		F.reduce()
// 		expect(F.toInputString()).toBe(`1<2 3
// ^ ^ v
// 2 3>1
//     ^
// 3 1 2`)
// 	});
//
// 	test('should parse and output a medium Futoshiki', function () {
// 		const str = `_ _ _<_ _
//         ^
// 3 _ 4 2 _
//
// 1 _ _ _ 4
//       v
// _>_ 1 _ _
//   v
// _ _ _ _ _`
//
// 		const F = new Futoshiki(5)
// 		F.parse(str)
// 		F.reduce()
// 		expect(F.isSolved()).toBe(true)
// 		expect(F.isValid()).toBe(true)
// 	})
//
// 	test('should parse and output a complex Futoshiki', function () {
// 		const str = `_ _ _>_ _
// ^
// _ 2>_ 4 _
//   ^
// _ _ _>_ _
//
// _ _<_ _ _
//         ^
// 4<_ _ _ _`
//
// 		const F = new Futoshiki(5)
// 		F.parse(str)
// 		F.reduce()
// 	})
//
// 	test('should parse and output an extreme Futoshiki', function () {
// 		const str = `_ _ _ _ 6 _
// v
// 4 2 _ _ 1 _
//   v   v   v
// _ _ _ _ _ 5
// ^
// _ _ _ _ _ _
//       v
// _ _ _<_ _<_
//           ^
// _ _ _ _ _ _`
//
// 		const F = new Futoshiki(6)
// 		F.parse(str)
// 		F.reduce()
//
// 		expect(F.isValid()).toBe(true)
// 		expect(F.isSolved()).toBe(true)
//
// 		expect(F.toInputString()).toBe("5 3 4 1 6 2\n" +
// 			"v          \n" +
// 			"4 2 3 5 1 6\n" +
// 			"  v   v   v\n" +
// 			"2 1 6 3 4 5\n" +
// 			"^          \n" +
// 			"3 4 2 6 5 1\n" +
// 			"      v    \n" +
// 			"6 5 1<4 2<3\n" +
// 			"          ^\n" +
// 			"1 6 5 2 3 4")
// 	})
//
// 	test('should generate an easy Futoshiki', function () {
// 		const difficulty = FUTOSHIKI_DIFFICULTY.EASY
// 		const F = new FutoshikiGenerator_oldBak(5)
// 		F.generate(difficulty)
//
// 		const F2 = new Futoshiki(5)
// 			.parse(F.toInputString())
// 		F2.reduce()
//
// 		expect(F2.isValid()).toBe(true)
// 		expect(F2.isSolved()).toBe(true)
// 		expect(F2.reduceDifficulty).toBe(difficulty)
// 	})
//
// 	test('should generate a medium Futoshiki', function () {
// 		const difficulty = FUTOSHIKI_DIFFICULTY.MEDIUM
// 		const F = new FutoshikiGenerator_oldBak(5)
// 		F.generate(difficulty)
//
// 		const F2 = new Futoshiki(5)
// 			.parse(F.toInputString())
// 		F2.reduce()
//
// 		expect(F2.isValid()).toBe(true)
// 		expect(F2.isSolved()).toBe(true)
// 		expect(F2.reduceDifficulty).toBe(difficulty)
// 	})
//
// 	test('should generate a hard Futoshiki', function () {
// 		const difficulty = FUTOSHIKI_DIFFICULTY.HARD
// 		const F = new FutoshikiGenerator_oldBak(5)
// 		F.generate(difficulty)
//
// 		const F2 = new Futoshiki(5)
// 			.parse(F.toInputString())
// 		F2.reduce()
//
// 		expect(F2.isValid()).toBe(true)
// 		expect(F2.isSolved()).toBe(true)
// 		expect(F2.reduceDifficulty).toBe(difficulty)
// 	})
//
// 	test('should generate an easy large Futoshiki', function () {
// 		const difficulty = FUTOSHIKI_DIFFICULTY.EASY
// 		const F = new FutoshikiGenerator_oldBak(9)
// 		F.generate(difficulty)
//
// 		const F2 = new Futoshiki(9)
// 			.parse(F.toInputString())
// 		F2.reduce()
//
// 		expect(F2.isValid()).toBe(true)
// 		expect(F2.isSolved()).toBe(true)
// 		expect(F2.reduceDifficulty).toBe(difficulty)
// 	})
//
// 	test('should solve a 9x9 Futoshiki', function () {
// 		const F = new Futoshiki(9)
// 			.parse(`8 _<_>_ _ _ _ _>_
//             ^
// _ _ _ _ 8 _ _ 4 9
//             ^
// _<_ _ _ _ _ _ _ _
//       v
// _ _ 7 _ _ 2>_ _ _
// ^     v
// _ _ 1 _ _ 9 _<_ _
//   ^     v       ^
// 1 5 _>_ _ _<_ _ _
//           v ^
// _ _<_ _<_>_ _ _>3
// v       v
// _ _<_ 8 _ _>_ _ 2
//     ^     v     ^
// _ _ _ _>3 _ _ _ _`)
//
// 		// console.log(F.toInputString())
// 		F.reduce()
// 		console.log(F.isSolved());
// 		console.log('GUESSES', F.remainingGuesses());
// 		let secu = 0
// 		while (F.remainingGuesses() > 0) {
// 			console.log(`GUESS ${secu}`)
// 			console.log(F.toInputString())
// 			F.removeGuess()
//
// 			secu++
// 			if (secu > 40) break
// 		}
// 	})
// })
