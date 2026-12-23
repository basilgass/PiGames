# Takuzu - API

This page describes the `Takuzu` class, the **facade** of the game: everything needed to build an interface (grid, player input, checking, hints, undo) without knowing the solver or the generator.

```ts
import {Takuzu} from "pigames"
```

`Takuzu` shares most of its members with `Futoshiki`: both extend `GameFacade`. The history, the events, the snapshots, the validation, the hints and the notes work **the same way**, and the [Futoshiki API](../futoshiki/api) describes them in more detail (events, history, building an interface). This page gives the signatures for Takuzu, and what is specific to the game.

The tables of members, fields and types of this page are **generated** from the types and the JSDoc of the code (`npm run docs:sync`): they cannot drift from the API.

## The rules

A Takuzu grid is filled with `0` and `1`, so that:

1. every row and every column holds **as many 0 as 1**;
2. **no three equal values** follow each other, in a row or in a column;
3. **no two rows** (and no two columns) are the **same**.

## Overview

- `Takuzu` holds **the state of a game**: a grid of cells, with the displayed values (`given`), the values entered by the player (`userValue`) and the player's notes (`userCandidates`).
- Rows and columns start at **0**. The grid is a **square**, with an **even number of rows from 4 to 20** and as many columns. The size is given as a number (`8`) or as `{rows: 8, cols: 8}`; a grid that is not a square is refused. A value is `0` or `1`, and an empty cell is `null`.
- The facade draws nothing. It keeps the history of the player's moves (`undo`, `redo`) and **tells the interface** when something changes (`onChange`).
- A new game is **empty** (0 rows and 0 columns): fill it with `generate`, `parse`, `fromPuzzle`, `fromSnapshot` or `emptyGrid`.
- Most of the writing methods return the game (`this`) and can be chained.

## Quick start

```ts
const game = new Takuzu().generate(8)   // an 8x8 puzzle with one solution

game.rows                      // 8
game.getSize()                 // {rows: 8, cols: 8}
game.grid[0][0].given          // 0, 1, or null when the value is hidden

game.setUserValue(1, 2, 1)     // the player writes 1 (refused on a cell of the puzzle)
game.toggleUserCandidate(1, 3, 0)   // the player notes that the cell may be a 0
game.validateUserValues()      // updates the contradictions
game.hasContradiction(game.grid[1][2])

game.undo()                    // cancels the last move
game.hint()                    // { row, col, value, kind }: the next cell to find
game.getDifficulty()           // the level of the puzzle, from 0 to 5
game.isSolved()                // true when the whole grid is right
```

A grid built by hand, or read from a text:

```ts
const built = new Takuzu()
    .emptyGrid(4)
    .setGiven(0, 0, 1)
    .setGiven(1, 2, 0)

const fromText = new Takuzu().parse([
    '1__0',
    '__1_',
    '____',
    '0__1',
].join('\n'))
```

## Data model

### `TakuzuCell`

A cell of the grid, `game.grid[row][col]`.

<!--@include: ../futoshiki/_generated/fields-TakuzuCell.md-->

- The value that a cell shows is `getCellValue(cell)`: the given value if there is one, otherwise the player's.
- The notes are a **bit mask**: the bit `0` is the value 0 and the bit `1` is the value 1, so a cell can note `[0]`, `[1]` or both. `0` means no note (never `null`).
- `contradiction.value` is filled by `validateUserValues()`: it is true on every cell that breaks a rule. `hasContradiction(cell)` reads it.

### `TakuzuPuzzle`

The puzzle alone, without what the player entered, as the solver reads it.

<!--@include: ../futoshiki/_generated/fields-TakuzuPuzzle.md-->

### `TakuzuSnapshot`

The whole state of a game, with nothing computed: the puzzle, the player's values and notes (one bit mask per cell), and an `id` chosen by the caller (it can be `""`). A snapshot holds only numbers, texts and arrays: it can be saved as JSON (`localStorage`, a file, the network).

<!--@include: ../futoshiki/_generated/fields-TakuzuSnapshot.md-->

## The `Takuzu` class

<!--@include: ../futoshiki/_generated/constructors-Takuzu.md-->

### Accessors

<!--@include: ../futoshiki/_generated/members-Takuzu-accessors.md-->

### Creating a game

<!--@include: ../futoshiki/_generated/members-Takuzu-creating-a-game.md-->

**Format of the text of `parse`**: one line for each row, one character for each cell. The number of lines is even, and a line may be shorter than the grid (it is padded with empty cells).

| Character | Meaning |
|---|---|
| `0`, `o` or `O` | the value 0 |
| `1`, `x` or `X` | the value 1 |
| `_` or a space | an empty cell |

When the text is invalid (an odd number of lines, a line that is too long, another character), `parse` throws an error and the game is **not changed**: nothing is replaced and no event is emitted. For a wrong character, the message gives its **row and column, starting at 0**.

### Loading and saving a game

<!--@include: ../futoshiki/_generated/members-Takuzu-loading-and-saving-a-game.md-->

`fromPuzzle`, `fromSnapshot`, `generate`, `parse` and `emptyGrid` **replace the whole game**: the history is emptied and the `grid` event is emitted.

`share()` writes the puzzle in the format of `parse`: one line for each row, with `_` for a hidden value. `parse(share())` gives back the same puzzle.

### Validating data

Before loading data that comes from outside (a file, a link, the network), these methods tell if it is valid **without changing the game**. The loading methods throw an error that tells what is wrong instead.

<!--@include: ../futoshiki/_generated/members-Takuzu-validation-of-the-data.md-->

A value must be `null` (empty), `0` or `1`: a decimal number, `NaN`, `2` or a text is refused. The grid must be a square with an even size, from 4 to 20.

### Reading the grid

<!--@include: ../futoshiki/_generated/members-Takuzu-reading-the-grid.md-->

### Editing the puzzle

For a grid editor.

<!--@include: ../futoshiki/_generated/members-Takuzu-editing-the-puzzle.md-->

These methods forget the known solution, but they change neither the history nor the events: they are made to build a puzzle, not to play.

### The values and the notes of the player

<!--@include: ../futoshiki/_generated/members-Takuzu-the-values-and-the-notes-of-the-player.md-->

Every move is kept in the history and **emits a `user` event**. Writing the same value twice is not a move: nothing is kept and nothing is emitted.

`setUserCandidates` replaces all the notes of a cell in **one move** (one event, one `undo`): use it to cycle through the states of a cell, rather than a `clearUserCandidates` followed by a `toggleUserCandidate`, which leave two moves in the history.

```ts
// A click on a cell: empty, then 0, then 1, then empty again.
function onClick(row: number, col: number) {
    const value = game.grid[row][col].userValue

    if (game.isGiven(row, col)) return
    game.setUserValue(row, col, value === null ? 0 : value === 0 ? 1 : null)
}

// A click in "notes" mode: no note, then a 0, then a 1, then no note again.
function onNoteClick(row: number, col: number) {
    const [note] = game.getUserCandidates(row, col)

    game.setUserCandidates(row, col, note === undefined ? [0] : note === 0 ? [1] : [])
}
```

### Validation

<!--@include: ../futoshiki/_generated/members-Takuzu-validation.md-->

The difference between the two checks: `validateUserValues` only knows the rules, so it does not report a wrong value that contradicts nothing yet; `checkUserValues` reports it. The game never calls `validateUserValues` by itself, not even after `undo` or `redo`: the interface decides when to show the errors.

### The solution and the hints

<!--@include: ../futoshiki/_generated/members-Takuzu-the-solution-and-the-hints.md-->

**`hint()`** gives `{row, col, value, kind}` or `null`:

- `kind: 'wrong'`: the first wrong value of the player, with the right value;
- otherwise, the **next cell that the logic finds without any guess**, starting from the displayed values **and the player's values** (they are right, since the wrong ones are reported first). `kind` says how: `'single'`, `'remaining'` or `'hole'` (see [The logic of the solver](#the-logic-of-the-solver));
- `null`: no unique solution, the grid is finished, or the logic is stuck with the values that are written (the next step needs a guess).

The hint is always a cell that is still empty, and it stays the same until the player fills that cell. To show **all** the wrong values, not only the first, use `checkUserValues()`.

### History

<!--@include: ../futoshiki/_generated/members-Takuzu-history.md-->

- The history keeps the **last 300 moves** and is emptied when the game is replaced.
- A new move after an `undo` removes what could have been redone.
- `undo` and `redo` throw an error when there is nothing to do: test `canUndo()` and `canRedo()` first.

### Events

<!--@include: ../futoshiki/_generated/members-Takuzu-events.md-->

The events are the same as in Futoshiki: a `user` event after a move (`edit`, `undo` or `redo`) and a `grid` event when the whole game is replaced. See [Events](../futoshiki/api#events) for the content of the events, the order of the calls and an example. For the notes, the values of a change are **masks**.

## Generating a puzzle

`new Takuzu().generate(size, config)` (`size` is a number or `{rows, cols}`) gives `config` to the solver, which is called for every clue that the generator tries to hide. Every option is optional.

<!--@include: ../futoshiki/_generated/fields-TakuzuConfig.md-->

- **`maxGuesses`** goes from **0 to 20**. 20 is the limit of the game: above it, a puzzle is not a game any more, and a larger value is refused with a `RangeError`. When the limit is reached, uniqueness is not proven, so the generator keeps the clue.
- **`maxGuesses: 0`** gives a puzzle that the logic alone solves: no guess at all.
- A puzzle is **unique within the limit of guesses**: a clue that the generator kept because the proof needed more guesses than the limit may be useless for a solver without any limit. So the puzzle is minimal for the game, not always for `solveTakuzu` called with no `maxGuesses`.
- **`bigHoles`** lets the logic use the technique `hole`. It is on by default.
- **`minDifficulty`** is a floor, where `maxGuesses` is a ceiling. The generator rates every puzzle and makes a new one while the rating is below the level wanted, up to **`maxAttempts`** attempts (10 by default). When no attempt reaches the level, the best puzzle is given, so **the level is not guaranteed**. The level of a Takuzu puzzle goes from 0 to 5, so `minDifficulty: 6` can never be reached.
- An option that is given with a value that is not valid is an **error** (`RangeError` for a number out of range, `Error` for a wrong type), and the game is **not changed**. An option that is missing, or `undefined`, takes its default. `isValidConfig(config)` tells it without throwing.

### Presets: `TAKUZU_PRESETS`

The library exports four presets, indexed by `Difficulty`:

<!--@include: ../futoshiki/_generated/presets-Takuzu.md-->

```ts
import {Takuzu, TAKUZU_PRESETS} from "pigames"

const game = new Takuzu().generate(10, TAKUZU_PRESETS.hard)

// change one option: copy the preset
new Takuzu().generate(10, {...TAKUZU_PRESETS.hard, maxGuesses: 1})
```

Each value is a `Partial<TakuzuConfig>`. `expert` asks for a minimum level of 2 (at least two guesses are needed). `easy` and `medium` are the same today, because `bigHoles` is on by default. Both say `maxGuesses: 0` on purpose: the game gives 20 when a preset says nothing, and the puzzles of `easy` then needed 14 to 17 guesses on average (level 5).

### Duration of the generation

The generation is **synchronous**: it blocks the main thread. Averages on generated grids, in milliseconds (5 runs up to the size 12, 3 runs after):

| Size | default (`easy`) | `hard` | `expert` |
|---|---|---|---|
| 4 | 4 | | |
| 6 | 17 | | |
| 8 | 69 | 23 | 31 |
| 10 | 239 | | |
| 12 | 429 | 142 | 189 |
| 14 | 1,055 | | |
| 16 | 1,734 | 657 | 1,082 |
| 18 | 2,987 | | |
| 20 | 5,748 | 1,749 | |

The time grows quickly with the size: one search is made for every clue that the generator tries to hide. A low `maxGuesses` makes it much faster (compare `hard`, with 2 guesses, and the default). With `minDifficulty`, the time is multiplied by the number of attempts that are made. To keep the interface free on the large sizes, generate in a Web Worker (see [Possible improvements](#possible-improvements)). There is no asynchronous version in the library.

## Rating the difficulty

```ts
game.getDifficulty()              // 0 to 5, or null
solveTakuzu(game.toPuzzle()).difficultyRating   // the same, with no game
```

The level is the number of guesses that the weakest search needs to prove the puzzle unique, up to 5:

| Level | What it takes |
|---|---|
| 0 | the logic alone |
| 1 to 4 | 1, 2, 3 or 4 guesses |
| 5 | 5 guesses or more (the level never goes above 5) |

`null` when the puzzle does not have exactly one solution, **or** when proving it needs more guesses than the game allows (20): the game does not tell the two cases apart. The level is the one of the puzzle, not of a player.

## The logic of the solver

The solver fills the cells that the rules force, as long as something changes. Each cell that it finds has a **technique**, which `hint()` and `SolverResult.deductions` give:

<!--@include: ../futoshiki/_generated/type-TakuzuDeductionTechnique.md-->

When the logic is stuck, the solver **guesses**: it picks an empty cell, tries 0, and tries 1 if the first fails, going back when a rule is broken (backtracking). Every guess counts. The search stops at the second solution, or when `maxGuesses` is reached.

## The solver alone

The solver does not depend on the game. It reads a `TakuzuPuzzle` (so `game.toPuzzle()`) and does not change it. Called alone, it has **no limit of guesses** by default.

<!--@include: ../futoshiki/_generated/functions-Takuzu.md-->

```ts
import {solveTakuzu} from "pigames"

const result = solveTakuzu(game.toPuzzle(), {maxGuesses: 0})   // the logic alone
```

The cells of `result.ambiguousCells` have a `value` that is a **mask of candidates**: the bit 0 is set when the value 0 is possible, the bit 1 when the value 1 is possible. An empty cell that the logic could not decide has the mask `0b11` (3), and the cell of a contradiction has the mask `0`. A cell with one value only has `0b01` (0) or `0b10` (1), and is never listed.

<!--@include: ../futoshiki/_generated/fields-SolverResult.md-->

<!--@include: ../futoshiki/_generated/fields-SolverDeduction.md-->

## Errors

| Case | Error |
|---|---|
| size out of 4 to 20, odd, or a grid that is not a square (`rows` different from `cols`) | `RangeError` |
| row, column or value out of the limits (`setGiven`, `setUserValue`, `setUserCandidates`, `getRow`...): a value other than `0`, `1` or `null`, a decimal number, `NaN`, or `null` in a list of notes | `RangeError` |
| an entry on a cell of the puzzle | `Error` |
| invalid text for `parse` | `Error`, with the row and the column of the character in the message (starting at 0); the game is not changed |
| invalid `fromPuzzle`, `fromSnapshot` | `Error`, with what is wrong in the message (a size that is not valid is a `RangeError`); the game is not changed. `isValidPuzzle` and `isValidSnapshot` answer `false` instead of throwing |
| invalid option of `generate` (`minDifficulty`, `maxAttempts`, `maxGuesses` out of 0 to 20, `bigHoles` of the wrong type); `isValidConfig` answers `false` instead of throwing | `RangeError` for a number out of range, `Error` otherwise; the game is not changed |
| `undo` or `redo` with nothing to do, or too many steps | `RangeError` |
| a grid that cannot be filled (very unlikely) | `Error` |

## Possible improvements

What is missing, or could be done, with the reason when it is known. Nothing here is a bug.

**Generation**

- **Slow generation on the large sizes.** A grid of 16 takes about 1.7 s, and a grid of 20 about 6 s, with the default options. The generator makes one search for every clue that it hides, and each search may go as far as 20 guesses. Ideas: a lower default limit of guesses (to measure with 2, 4 and 10), or generating in a Web Worker. A worker receives the size and the options, calls `generate`, and sends back `game.toPuzzle()`, which is plain data; the main thread rebuilds the game with `fromPuzzle`. Not worth it under the size 12 (under 0.5 s).
- **The filling of the grid.** The complete grid is built cell by cell, going back at a dead end, and the filling is abandoned after 300 dead ends (and the generator starts again, up to 2000 times). The size 20 works, but this is the limit of the method. Idea: apply the rules of the solver while filling, so that fewer dead ends are met.
- **A level that cannot be reached.** `minDifficulty` accepts 0 to 6, but the level of Takuzu stops at 5, and a level above `maxGuesses + 1` cannot be reached either. This is not checked: the generator makes all its attempts and gives the best puzzle.
- **The presets.** `easy` and `medium` give the same options, since `bigHoles` is on by default. A preset that turns `bigHoles` off would make `easy` really easier.
- **A puzzle minimal for any solver.** The generator keeps a clue when the proof needs more guesses than the limit of the game (20), so a few clues may be useless for `solveTakuzu` with no `maxGuesses`. A second pass with a larger limit could remove them.

**Rating and hints**

- **Two answers in one.** `getSolution`, `getDifficulty` and `hasUniqueSolution` give the same result for "several solutions" and "too hard to prove within 20 guesses". The solver tells them apart (`unresolved`), but the facade does not keep it.
- **A "reveal" hint in the library.** When the logic is stuck, `hint()` gives `null`. The fallback (choose an empty cell and give its value from `getSolution()`) exists only in the demo (`nextHint` of `TakuzuGrid.vue`).

**The solver**

- **Identical rows and columns.** The rule "no two identical rows (or columns)" is only checked on a complete grid (`#isResolved`), not when a cell fills its row or its column (a `TODO` of `#cellRaiseContradiction`). Checking it earlier would cut branches of the search.
- **Detection of the three equal values.** The rule is checked towards the next two cells in each direction, so a triple where the cell that was just written is the middle one is not detected at the moment it is written.
- **The technique `hole`** only knows the holes of three and four cells.
- **Repeated work.** The rows and the columns are rebuilt as texts at every call, in the solver and in the generator (`isValueAvailable`): caching them would be faster.

**The game**

- **Editing the puzzle with the history.** `setGiven` and `clearGiven` go through neither the history nor the events. A grid editor with undo would need them.
- **Automatic validation.** The game never validates the player's values by itself. An option could validate after every move.
- **Stricter options.** `maxGuesses` accepts a decimal number (`1.5`), which behaves like its integer part.

**Documentation**

- **Generated fragments.** The fragments of this page are generated in the folder of the Futoshiki documentation (`docs/games/futoshiki/_generated`), because the script was written for one game. A shared folder would be cleaner.
- **Check the examples.** The examples of this page are not run: a script could do it, and fail on a wrong comment.
