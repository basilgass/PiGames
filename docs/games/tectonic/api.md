# Tectonic - API

This page describes the `Tectonic` class, the **facade** of the game: everything needed to build an interface (grid, regions, player input, checking, hints, undo) without knowing the solver or the generator.

```ts
import {Tectonic} from "pigames"
```

`Tectonic` shares most of its members with `Futoshiki` and `Takuzu`: they all extend `GameFacade`. The history, the events, the snapshots, the validation, the hints and the notes work **the same way**, and the [Futoshiki API](../futoshiki/api) describes them in more detail (events, history, building an interface). This page gives the signatures for Tectonic, and what is specific to the game: the regions.

The tables of members, fields and types of this page are **generated** from the types and the JSDoc of the code (`npm run docs:sync`): they cannot drift from the API.

## The rules

A Tectonic grid is cut into **regions**, and is filled with numbers so that:

1. every region of `n` cells holds **each value from 1 to `n` exactly once**;
2. **no two cells that touch** hold the same value, whether they touch by a side or by a corner (so a cell has up to eight neighbours, and the four cells of a square of 2 x 2 are four different values).

## Overview

- `Tectonic` holds **the state of a game**: a grid of cells, with the region of the cell (`region`), the displayed value (`given`), the value entered by the player (`userValue`) and the player's notes (`userCandidates`).
- Rows and columns start at **0**. The grid has **from 5 to 12 rows and from 5 to 12 columns**, and the two can differ: a grid of 5 x 12 is valid. The size is given as a number (`8`, a square) or as `{rows: 8, cols: 12}`.
- A **region** is a group of cells that touch by a side. The regions are numbered from 1 with no gap. A region can have any number of cells, down to one cell (it is then always `1`).
- A value goes from `1` to the **size of the biggest region**, in any cell: a value that is too big for the region of its own cell is a mistake that the player can make, and `validateUserValues` shows it. A displayed value always fits its region. An empty cell is `null`.
- The facade draws nothing. It keeps the history of the player's moves (`undo`, `redo`) and **tells the interface** when something changes (`onChange`).
- A new game is **empty** (0 rows and 0 columns): fill it with `generate`, `parse`, `fromPuzzle`, `fromSnapshot` or `emptyGrid`.
- Most of the writing methods return the game (`this`) and can be chained.

## Quick start

```ts
import {Tectonic, TECTONIC_PRESETS} from "pigames"

const game = new Tectonic().generate({rows: 8, cols: 8}, TECTONIC_PRESETS.medium)   // a puzzle with one solution

game.getSize()                 // {rows: 8, cols: 8}
game.grid[0][0].region         // the number of the region of the cell, from 1
game.grid[0][0].given          // the displayed value, or null when it is hidden
game.getRegions()              // the region of every cell, by row then by column
game.getRegionsColor()         // Map: region number -> a color from 0 to 3, two regions that touch never share one

game.setUserValue(1, 2, 3)     // the player writes 3 (refused on a cell of the puzzle)
game.toggleUserCandidate(1, 3, 2)   // the player notes that the cell may be a 2
game.validateUserValues()      // updates the contradictions
game.hasContradiction(game.grid[1][2])

game.undo()                    // cancels the last move
game.hint()                    // { row, col, value, kind }: the next cell to find
game.getDifficulty()           // the level of the puzzle, from 0 to 5
game.isSolved()                // true when the whole grid is right
```

A puzzle written by hand, or read from a text (the example below is a grid of 5 x 5 with six regions):

```ts
const fromText = new Tectonic().parse([
    '_/1,2/1,_/2,_/2,1/3',
    '_/1,_/1,_/2,_/2,_/3',
    '_/4,_/4,_/5,5/3,_/3',
    '2/4,_/4,_/5,_/6,_/3',
    '_/4,1/6,4/6,_/6,2/6',
].join('\n'))

const fromData = new Tectonic().fromPuzzle({
    rows: 5, cols: 5,
    givens: [[null, 2, null, null, 1], [null, null, null, null, null], [null, null, null, 5, null], [2, null, null, null, null], [null, 1, 4, null, 2]],
    regions: [[1, 1, 2, 2, 3], [1, 1, 2, 2, 3], [4, 4, 5, 3, 3], [4, 4, 5, 6, 3], [4, 6, 6, 6, 6]],
})
```

The solution of that puzzle:

```
1 2 1 2 1
3 4 3 4 3
1 5 1 5 2
2 3 2 3 4
4 1 4 5 2
```

## Data model

### `TectonicCell`

A cell of the grid, `game.grid[row][col]`.

<!--@include: ../futoshiki/_generated/fields-TectonicCell.md-->

- The value that a cell shows is `getCellValue(cell)`: the given value if there is one, otherwise the player's.
- The notes are a **bit mask**: the bit `v` is set when the value `v` is noted, so a cell can note `[1, 3]` or `[2, 4, 5]`. `0` means no note (never `null`).
- `contradiction` is filled by `validateUserValues()`: `hasContradiction(cell)` reads it, whatever the kind.

### `TectonicContradiction`

The three rules that a value can break, one flag for each.

<!--@include: ../futoshiki/_generated/fields-TectonicContradiction.md-->

Every cell that is part of a conflict is flagged, the displayed ones too: two cells that touch with the same value are both flagged. Only the cells that have a value are checked.

### `TectonicPuzzle`

The puzzle alone, without what the player entered, as the solver reads it.

<!--@include: ../futoshiki/_generated/fields-TectonicPuzzle.md-->

### `TectonicSnapshot`

The whole state of a game, with nothing computed: the puzzle, the player's values and notes (one bit mask per cell), and an `id` chosen by the caller (it can be `""`). A snapshot holds only numbers, texts and arrays: it can be saved as JSON (`localStorage`, a file, the network).

<!--@include: ../futoshiki/_generated/fields-TectonicSnapshot.md-->

## The `Tectonic` class

<!--@include: ../futoshiki/_generated/constructors-Tectonic.md-->

### Accessors

<!--@include: ../futoshiki/_generated/members-Tectonic-accessors.md-->

### Creating a game

<!--@include: ../futoshiki/_generated/members-Tectonic-creating-a-game.md-->

**Format of the text of `parse`**: one line for each row, one group `value/region` for each cell, the groups of a line separated by commas. A line must have as many groups as the first one.

| Part | Meaning |
|---|---|
| `value` | a number from 1, or `_` for a hidden value |
| `region` | the number of the region, from 1 (always written) |

```
3/1,_/1,_/2,_/2,_/3
_/1,2/1,_/2,_/3,_/3
```

When the text is invalid (a line with another number of groups, a value that is not a number, a region that is missing or not an integer from 1), `parse` throws an error and the game is **not changed**: nothing is replaced and no event is emitted. The message gives the **line and the column, starting at 1**. Then the puzzle itself is checked (see [Validating data](#validating-data)): the size, the shape of the regions and the displayed values.

### Loading and saving a game

<!--@include: ../futoshiki/_generated/members-Tectonic-loading-and-saving-a-game.md-->

`fromPuzzle`, `fromSnapshot`, `generate`, `parse` and `emptyGrid` **replace the whole game**: the history is emptied and the `grid` event is emitted.

`share()` writes the puzzle in the format of `parse`: one line for each row, with `_` for a hidden value. `parse(share())` gives back the same puzzle. The values of the player are not written.

### Validating data

Before loading data that comes from outside (a file, a link, the network), these methods tell if it is valid **without changing the game**. The loading methods throw an error that tells what is wrong instead.

<!--@include: ../futoshiki/_generated/members-Tectonic-validation-of-the-data.md-->

A puzzle is valid when:

1. the grid has from 5 to 12 rows and from 5 to 12 columns, and the regions have the same shape as the displayed values;
2. every region number is an **integer from 1**, and the numbers go from 1 to the number of regions **with no gap**;
3. every region is **in one piece**: its cells touch by a side (a region cut in two pieces that meet only at a corner is refused);
4. every displayed value is from 1 to **the size of its own region**.

A region has any size from 1 cell. A value is `null` (empty) or an integer from 1: a decimal number, `NaN`, `0` or a text is refused.

### Reading the grid

<!--@include: ../futoshiki/_generated/members-Tectonic-reading-the-grid.md-->

**`getRegionsColor()`** is made for an interface that draws the regions apart, with a color for each one. Four colors are always enough for a flat map (the four color theorem), and **three are not**: at least one region needs a fourth color in about 6 grids out of 10 of 8 x 8, and in nearly every grid of 12 x 12 (measured on the grids that the generator makes). The colors go from 0 to 3, always the same ones for the same regions.

```ts
const palette = ['bg-sky-400/25', 'bg-amber-500/25', 'bg-teal-500/25', 'bg-pink-400/25']
const colors = game.getRegionsColor()

const classOf = (cell: TectonicCell) => palette[colors.get(cell.region)!]
```

### Editing the puzzle

For a grid editor.

<!--@include: ../futoshiki/_generated/members-Tectonic-editing-the-puzzle.md-->

These methods forget the known solution, but they change neither the history nor the events: they are made to build a puzzle, not to play. The regions are set with `fromPuzzle`: there is no method that changes the region of one cell.

### The values and the notes of the player

<!--@include: ../futoshiki/_generated/members-Tectonic-the-values-and-the-notes-of-the-player.md-->

Every move is kept in the history and **emits a `user` event**. Writing the same value twice is not a move: nothing is kept and nothing is emitted.

`setUserCandidates` replaces all the notes of a cell in **one move** (one event, one `undo`): use it to cycle through the states of a cell, rather than a `clearUserCandidates` followed by a `toggleUserCandidate`, which leave two moves in the history.

```ts
// A click on a cell: put the value that is selected, or clear the cell when it is already there.
function onClick(row: number, col: number, selected: number) {
    if (game.isGiven(row, col)) return

    const value = game.grid[row][col].userValue
    game.setUserValue(row, col, value === selected ? null : selected)
}
```

### Validation

<!--@include: ../futoshiki/_generated/members-Tectonic-validation.md-->

`validateUserValues` flags a value on a cell when:

- the value is **above the size of the region** of the cell (`contradiction.value`): a 5 in a region of 4 cells;
- the value is **twice in the region** (`contradiction.region`);
- the value is on a cell that **touches** this one, by a side or by a corner (`contradiction.neighbour`).

The difference between the two checks: `validateUserValues` only knows the rules, so it does not report a wrong value that contradicts nothing yet; `checkUserValues` reports it. The game never calls `validateUserValues` by itself, not even after `undo` or `redo`: the interface decides when to show the errors.

### The solution and the hints

<!--@include: ../futoshiki/_generated/members-Tectonic-the-solution-and-the-hints.md-->

**`hint()`** gives `{row, col, value, kind}` or `null`:

- `kind: 'wrong'`: the first wrong value of the player, with the right value;
- otherwise, the **next cell that the logic finds without any guess**, starting from the displayed values **and the player's values** (they are right, since the wrong ones are reported first). `kind` says how: `'single'`, `'hidden single'`, `'neighbour'` or `'subset'` (see [The logic of the solver](#the-logic-of-the-solver));
- `null`: no unique solution, the grid is finished, or the logic is stuck with the values that are written (the next step needs a guess).

The hint is always a cell that is still empty, and it stays the same until the player fills that cell. To show **all** the wrong values, not only the first, use `checkUserValues()`.

### History

<!--@include: ../futoshiki/_generated/members-Tectonic-history.md-->

- The history keeps the **last 300 moves** and is emptied when the game is replaced.
- A new move after an `undo` removes what could have been redone.
- `undo` and `redo` throw an error when there is nothing to do: test `canUndo()` and `canRedo()` first.

### Events

<!--@include: ../futoshiki/_generated/members-Tectonic-events.md-->

The events are the same as in Futoshiki: a `user` event after a move (`edit`, `undo` or `redo`) and a `grid` event when the whole game is replaced. See [Events](../futoshiki/api#events) for the content of the events, the order of the calls and an example. For the notes, the values of a change are **masks**.

## Generating a puzzle

`new Tectonic().generate(size, config)` (`size` is a number or `{rows, cols}`) gives `config` to the generator and to the solver, which is called for every clue that the generator tries to hide. Every option is optional.

<!--@include: ../futoshiki/_generated/fields-TectonicConfig.md-->

To test some options before calling `generate`, use `isValidConfig`:

<!--@include: ../futoshiki/_generated/members-Tectonic-options-of-the-generator.md-->

- **`maxRegionSize`** goes from **5 to 9**, and it is the option that changes **the most** the puzzle that you get: the number of displayed values, which does not depend on the difficulty. With regions of 5 cells at most, about **15 %** of the cells are displayed; with 6, about 30 %; with 7, 40 to 45 %; with 9, about 60 %. The reason is the rules: with the values from 1 to 5, the squares of four cells that touch are very constrained, and few values are enough to fix a solution. The game refuses a size under 5, because almost every region would have to hold 4 cells, and the generator almost never finds a grid.
- **`allowSingletons: false`** removes the regions of one cell: each of them joins a region that touches it. A region of one cell is always `1`, so it is a value that the player gets for free.
- **`neighbours`** and **`subsets`** let the solver use the techniques of the levels 2 and 3 (see [The logic of the solver](#the-logic-of-the-solver)). They are on by default. A generator that is not allowed to use them keeps more values, and the puzzle is **solved with the simplest techniques only**: `neighbours: false` and `subsets: false` give the easiest puzzles.
- **`maxGuesses`** goes from **0 to 20**. 20 is the limit of the game, and it is what an option that says nothing gets. It is a **ceiling**, not a minimum: the generator hides a clue when the solver can still prove that the solution is unique **within that number of guesses**, so a higher limit makes **harder** puzzles (more clues hidden, more search to solve). **`maxGuesses: 0`** gives a puzzle that the logic alone solves.
- **`minDifficulty`** is a floor, where `maxGuesses` is a ceiling. The generator rates every puzzle and makes a new one while the rating is below the level wanted, up to **`maxAttempts`** attempts (10 by default). When no attempt reaches the level, the best puzzle is given, so **the level is not guaranteed**. The level goes from 0 to 5.
- An option that is given with a value that is not valid is an **error** (`RangeError` for a number out of range, `Error` for a wrong type), and the game is **not changed**. An option that is missing, or `undefined`, takes its default. `isValidConfig(config)` tells it without throwing.

### Presets: `TECTONIC_PRESETS`

The library exports four presets, indexed by `Difficulty`:

<!--@include: ../futoshiki/_generated/presets-Tectonic.md-->

```ts
import {Tectonic, TECTONIC_PRESETS} from "pigames"

const game = new Tectonic().generate({rows: 10, cols: 10}, TECTONIC_PRESETS.hard)

// change one option: copy the preset
new Tectonic().generate({rows: 10, cols: 10}, {...TECTONIC_PRESETS.hard, maxGuesses: 1})
```

Each value is a `Partial<TectonicConfig>`. All the presets have regions of 5 cells at most: it is the size that gives the most interesting puzzles, with about 15 % of the cells displayed. The levels differ by **what the solver is allowed to do**:

| Preset | The puzzle is solved by | Level (average) |
|---|---|---|
| `easy` | `single` and `hidden single` only, with no guess | 0 |
| `medium` | the logic alone, with `neighbour` | 1 |
| `hard` | at most 2 guesses | 1.5 to 3 |
| `expert` | 1 to 4 guesses, a level of 2 at least asked | 3.5 to 4.5 |

`easy` and `medium` say `maxGuesses: 0` on purpose: the game gives 20 when a preset says nothing, and the puzzles of a preset that says nothing need up to 16 or 20 guesses.

### Duration of the generation

The generation is **synchronous**: it blocks the main thread. Averages on generated grids, in milliseconds (8 runs, with the share of the cells that are displayed):

| Preset | 5 x 5 | 8 x 8 | 10 x 10 | 12 x 12 |
|---|---|---|---|---|
| `easy` | 14 (30 %) | 40 (21 %) | 92 (19 %) | 242 (16 %) |
| `medium` | 5 (20 %) | 38 (16 %) | 108 (14 %) | 324 (13 %) |
| `hard` | 5 (26 %) | 48 (16 %) | 272 (16 %) | 277 (12 %) |
| `expert` | 27 (23 %) | 145 (16 %) | 342 (13 %) | 987 (13 %) |

The slowest run was 2.5 s (an `expert` on a grid of 12 x 12). With `minDifficulty`, the time is multiplied by the number of attempts that are made (`expert` asks for the level 2). To keep the interface free on a large grid, generate in a Web Worker: it receives the size and the options, calls `generate`, and sends back `game.toPuzzle()`, which is plain data; the main thread rebuilds the game with `fromPuzzle`. There is no asynchronous version in the library.

How the generator works, in short: it draws regions at random, searches a solution for them, and starts again with other regions when there is none (most of the sets of regions have no solution: about one in ten on a grid of 12 x 12 with regions of 5 cells at most). It then hides the values one by one, and puts a value back when the solution is no longer unique. The regions are drawn so that they are **compact and not straight** (less than 1 % of the regions of three cells or more are in one row or in one column).

## Rating the difficulty

```ts
game.getDifficulty()              // 0 to 5, or null
solveTectonic(game.toPuzzle()).difficultyRating   // the same, with no game
```

The level is what the weakest search needs to prove the puzzle unique:

| Level | What it takes |
|---|---|
| 0 | `single` and `hidden single` |
| 1 | the technique `neighbour` |
| 2 | the techniques `neighbour` and `subset` |
| 3 to 5 | 1, 2, 3 or more guesses (the level never goes above 5) |

A guess is always above the logic: the level of a puzzle that needs one guess is 3. `null` when the puzzle does not have exactly one solution, **or** when proving it needs more guesses than the game allows (20): the game does not tell the two cases apart. The level is the one of the puzzle, not of a player.

## The logic of the solver

The solver fills the cells that the rules force, level after level, as long as something changes. Each cell that it finds has a **technique**, which `hint()` and `SolverResult.deductions` give:

<!--@include: ../futoshiki/_generated/type-TectonicDeductionTechnique.md-->

- **`single`**: a cell gets the values of its own region (1 to the number of cells of the region) **minus the values of the cells that are already solved** and that touch it or share its region. When one value is left, the cell is found.
- **`hidden single`**: in a region, a value that only **one** cell can still hold goes to that cell, even if the cell has other candidates. A value that no cell can hold is a contradiction.
- **`neighbour`**: in a region, a value can still go in two cells or more, and a cell **outside the region** touches all of them. One of them holds the value, and two cells that touch never share a value: the cell outside cannot hold it. For instance, a region of 3 cells in a column, and a cell on its side that touches all three: that cell cannot be 1, 2 or 3, even if no cell is solved yet.
- **`subset`**: `n` cells of a region have the same `n` candidates. These values can only be in these cells, so the other cells of the region lose them. In practice, this technique rarely changes the result, because the levels before it find nearly everything.

When the logic is stuck, the solver **guesses**: it picks the empty cell that has the fewest candidates, tries the smallest one, and tries the next one if the first fails, going back when a rule is broken (backtracking). Every guess counts. The search stops at the second solution, or when `maxGuesses` is reached.

## The solver alone

The solver does not depend on the game. It reads a `TectonicPuzzle` (so `game.toPuzzle()`) and does not change it. Called alone, it has **no limit of guesses** by default.

<!--@include: ../futoshiki/_generated/functions-Tectonic.md-->

```ts
import {solveTectonic} from "pigames"

const result = solveTectonic(game.toPuzzle(), {maxGuesses: 0})   // the logic alone
```

The cells of `result.ambiguousCells` have a `value` that is a **mask of candidates**: the bit `v` is set when the value `v` is still possible. A cell that the logic could not decide has several bits, and the cell of a contradiction has the mask `0`. A cell with one value only is never listed.

The solver reads the regions from the puzzle: `maxRegionSize` and `allowSingletons` are options of the generator, and the solver does not use them.

<!--@include: ../futoshiki/_generated/fields-SolverResult.md-->

<!--@include: ../futoshiki/_generated/fields-SolverDeduction.md-->

## Errors

| Case | Error |
|---|---|
| size out of 5 to 12 (rows or columns) | `RangeError` |
| row, column or value out of the limits (`setGiven`, `setUserValue`, `setUserCandidates`, `getRow`...): a value other than an integer from 1 or `null`, a decimal number, `NaN`, or `null` in a list of notes | `RangeError` |
| an entry on a cell of the puzzle | `Error` |
| invalid text for `parse` | `Error`, with the line and the column of the group in the message (starting at 1); the game is not changed |
| invalid `fromPuzzle`, `fromSnapshot`: regions of another shape than the grid, a number that is not an integer from 1, a gap in the numbers, a region in several pieces, a displayed value above the size of its region | `Error`, with what is wrong in the message (a size that is not valid is a `RangeError`); the game is not changed. `isValidPuzzle` and `isValidSnapshot` answer `false` instead of throwing |
| invalid option of `generate` (`minDifficulty`, `maxAttempts`, `maxGuesses` out of 0 to 20, `maxRegionSize` out of 5 to 9, `allowSingletons`, `neighbours` or `subsets` of the wrong type); `isValidConfig` answers `false` instead of throwing | `RangeError` for a number out of range, `Error` otherwise; the game is not changed |
| `undo` or `redo` with nothing to do, or too many steps | `RangeError` |
| no grid of regions with a solution found after 100 attempts (very unlikely with the presets) | `Error` |

## Possible improvements

What is missing, or could be done, with the reason when it is known. Nothing here is a bug.

**Generation**

- **The time on the large grids.** An `expert` puzzle on a grid of 12 x 12 takes about 1 s, and up to 2.5 s. Most of it is spent on the clues that the generator tries to hide, one search for each. Ideas: generating in a Web Worker (see [Duration of the generation](#duration-of-the-generation)), or a first pass that hides several clues at once.
- **The values of the full grid.** The solution that the generator starts from is the first one that the search finds, so the small values come first. It does not change that the puzzle has one solution, but the displayed values are not a uniform draw. Idea: write a few random values before the search.
- **The sizes of the regions.** The draw gives about two regions out of three the greatest size, because the squares of four cells need big regions. A puzzle with more small regions would need a rule that keeps the squares possible.
- **A size of region of 4.** The rules allow it, but almost every region would have to hold 4 cells, and the generator does not find a grid. A tiling by regions of 4 cells could be made on purpose.
- **The levels of the difficulty.** Without any guess, the logic has three levels only (0, 1 and 2), and the technique `subset` almost never decides a puzzle, so `hard` and `expert` differ by the guesses. More techniques (for instance the naked and hidden subsets of any size, written once for every game with values from 1 to n) would give more levels with no guess.
- **The presets.** `easy` and `medium` differ by the techniques that the solver may use, and by the regions of one cell, which do not change the difficulty much. Both give puzzles that look alike.

**Rating and hints**

- **Two answers in one.** `getSolution`, `getDifficulty` and `hasUniqueSolution` give the same result for "several solutions" and "too hard to prove within 20 guesses". The solver tells them apart (`unresolved`), but the facade does not keep it.
- **A "reveal" hint in the library.** When the logic is stuck, `hint()` gives `null`. The fallback (choose an empty cell and give its value from `getSolution()`) exists only in the demo.

**The game**

- **The regions.** There is no method that changes the region of one cell: a grid editor builds a `TectonicPuzzle` and loads it with `fromPuzzle`.
- **The colors.** `getRegionsColor` searches again at every call. A cache that lasts until the regions change would be faster on a large grid.
- **A grid of 4 columns.** The sizes start at 5 for the generator's sake. A grid of 5 x 4 is a valid puzzle for the rules, and the solver reads it, but the game refuses it.
- **Automatic validation.** The game never validates the player's values by itself. An option could validate after every move.

**Documentation**

- **Generated fragments.** The fragments of this page are generated in the folder of the Futoshiki documentation (`docs/games/futoshiki/_generated`), because the script was written for one game. A shared folder would be cleaner.
- **Check the examples.** The examples of this page are not run: a script could do it, and fail on a wrong comment.
