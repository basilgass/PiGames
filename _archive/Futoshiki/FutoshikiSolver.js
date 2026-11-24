import { FutoshikiCell } from "./FutoshikiCell";
import { Futoshiki } from "./Futoshiki";
export var FUTOSHIKI_STATE;
(function (FUTOSHIKI_STATE) {
    FUTOSHIKI_STATE[FUTOSHIKI_STATE["SOLVED"] = 1] = "SOLVED";
    FUTOSHIKI_STATE[FUTOSHIKI_STATE["NOT_VALID"] = -1] = "NOT_VALID";
    FUTOSHIKI_STATE[FUTOSHIKI_STATE["DIRTY"] = 0] = "DIRTY";
})(FUTOSHIKI_STATE || (FUTOSHIKI_STATE = {}));
export var FUTOSHIKI_SOLUTION;
(function (FUTOSHIKI_SOLUTION) {
    FUTOSHIKI_SOLUTION[FUTOSHIKI_SOLUTION["NOT_YET_SOLVED"] = -1] = "NOT_YET_SOLVED";
    FUTOSHIKI_SOLUTION[FUTOSHIKI_SOLUTION["NO_SOLUTION"] = 0] = "NO_SOLUTION";
    FUTOSHIKI_SOLUTION[FUTOSHIKI_SOLUTION["UNIQUE"] = 1] = "UNIQUE";
    FUTOSHIKI_SOLUTION[FUTOSHIKI_SOLUTION["MULTI"] = 2] = "MULTI";
})(FUTOSHIKI_SOLUTION || (FUTOSHIKI_SOLUTION = {}));
export class FutoshikiSolver {
    #originalFutoshiki;
    #guessId;
    #guesses;
    #solvedSteps;
    #solvedStepsMaxIteration;
    #numberOfGuesses;
    #snapshot;
    constructor(futoshiki) {
        this.#originalFutoshiki = futoshiki.clone();
        this.#snapshot = null;
        this.#solvedStepsMaxIteration = (futoshiki.size ** 3) * 100;
        this.reset();
    }
    get original() {
        return this.#originalFutoshiki;
    }
    get futoshiki() {
        try {
            return this.#guesses[this.#guessId].futoshiki;
        }
        catch (e) {
            throw new Error('Futoshiki not found');
        }
    }
    reset(futoshiki) {
        if (futoshiki && futoshiki.size !== this.#originalFutoshiki.size) {
            throw new Error('The size of the puzzle cannot be changed');
        }
        this.#guessId = 0;
        this.#guesses = [
            {
                futoshiki: futoshiki ? futoshiki.clone() : this.#originalFutoshiki.clone(),
                state: FUTOSHIKI_STATE.DIRTY
            }
        ];
        this.#solvedSteps = null;
        this.#numberOfGuesses = 0;
        this.#snapshot = null;
    }
    setAsClean() {
        Object.values(this.futoshiki.cells)
            .forEach(cell => cell.isDirty = false);
    }
    get solvedSteps() {
        return this.#solvedSteps;
    }
    set solvedSteps(value) {
        this.#solvedSteps = value;
    }
    get guessId() {
        return this.#guessId;
    }
    set guessId(value) {
        this.#guessId = value;
    }
    get guesses() {
        return this.#guesses;
    }
    set guesses(value) {
        this.#guesses = value;
    }
    get snapshot() {
        return this.#snapshot;
    }
    get numberOfGuesses() {
        return this.#numberOfGuesses;
    }
    get solvedStepsMaxIteration() {
        return this.#solvedStepsMaxIteration;
    }
    set solvedStepsMaxIteration(value) {
        this.#solvedStepsMaxIteration = value;
    }
    solve() {
        // Reset the puzzle
        Object.values(this.futoshiki.cells).forEach(cell => cell.reset());
        // Define the initial values by rows and columns
        this.setPossibleValues(); // the puzzle is dirty.
        this.solvedSteps = 0;
        while (this.solvedSteps < this.solvedStepsMaxIteration) {
            try {
                this.#solveLoop();
                this.guesses[this.guessId].state = this.futoshiki.getState();
                // Global puzzle check
                const state = this.getState();
                if (state !== FUTOSHIKI_SOLUTION.NOT_YET_SOLVED) {
                    return state;
                }
            }
            catch (e) {
                return FUTOSHIKI_SOLUTION.NO_SOLUTION;
            }
        }
        return FUTOSHIKI_SOLUTION.NO_SOLUTION;
    }
    #solveLoop() {
        this.setAsClean();
        this.solvedSteps++;
        if (this.#solveLoopRowsAndCols())
            return;
        if (this.#solveLoopUniquePossibility())
            return;
        if (this.#solveLoopChains())
            return;
        if (this.#solveLoopPairs())
            return;
        // If reaching the end, means that the puzzle is not solved and needs a guess
        if (this.#solveMakeAGuess())
            return;
    }
    #solveLoopRowsAndCols() {
        // This steps are always done at the beginning
        this.filterValuesByRowAndColumm();
        return this.futoshiki.isDirty();
    }
    #solveLoopUniquePossibility() {
        // Can be done once -> after this, move to the first step
        this.filterUniquePossibility();
        if (this.futoshiki.isDirty()) {
            this.solvedSteps++;
            // Some changes where made, go back to the first step
            return true;
        }
        return false;
    }
    #solveLoopChains() {
        let modified = false;
        // the chains are run multiple times until the puzzle is no more dirty.
        this.filterChains();
        while (this.futoshiki.isDirty()) {
            modified = true;
            this.solvedSteps++;
            if (this.solvedSteps > this.solvedStepsMaxIteration)
                throw new Error("security iteration reached: CHAINS");
            this.setAsClean();
            this.filterChains();
        }
        return modified;
    }
    #solveLoopPairs() {
        this.filterPairs();
        if (this.futoshiki.isDirty()) {
            this.solvedSteps++;
            if (this.solvedSteps > this.solvedStepsMaxIteration)
                throw new Error("security iteration reached: PAIRS");
            return true;
        }
        return false;
    }
    #solveMakeAGuess() {
        this.#numberOfGuesses++;
        // Create a snapshot of the puzzle before making the first guess !
        if (this.#snapshot === null) {
            this.#snapshot = this.futoshiki.clone();
        }
        // Find the first cell with the lowest multiple values
        // if more than one cell has the same number of values, select the one with the most lesser and greater cells
        const minCellValues = Math.min(...Object.values(this.futoshiki.cells).filter(cell => cell.values.length > 1).map(cell => cell.values.length));
        const guessCell = Object.values(this.futoshiki.cells)
            .filter(cell => cell.values.length === minCellValues)
            .sort((a, b) => b.lesserThan.length + b.greaterThan.length - a.lesserThan.length - a.greaterThan.length)[0];
        const guessValues = [...guessCell.values];
        // Create a new guess for each value of the cell
        for (let i = 0; i < guessValues.length; i++) {
            const value = guessValues[i];
            const cloned = this.futoshiki.clone();
            cloned.setValue(guessCell.x, guessCell.y, value);
            this.guesses.push({ futoshiki: cloned, state: FUTOSHIKI_STATE.DIRTY });
        }
        // Remove the original guess
        this.guesses.splice(this.#guessId, 1);
        // If there are too many guesses, means the puzzle is too complicated !
        if (this.guesses.length > 20) {
            throw new Error('Too many guesses');
        }
        // Select the first DIRTY guess
        this.#guessId = this.guesses.findIndex(guess => guess.state === FUTOSHIKI_STATE.DIRTY);
        return true;
    }
    getState() {
        // Go through each guess
        // if the guess is not_valid, remove it
        // if the guess is solved, check if it's unique
        // if the guess is dirty, return dirty
        // if no guess is left, return no_solution
        // Remove the not valid guesses
        this.guesses = this.guesses.filter(guess => guess.state !== FUTOSHIKI_STATE.NOT_VALID);
        // Check if there is no guess left
        if (this.guesses.length === 0) {
            return FUTOSHIKI_SOLUTION.NO_SOLUTION;
        }
        // Check the state of the remaining guesses
        const states = this.guesses.map(guess => guess.state);
        if (states.some(state => state === FUTOSHIKI_STATE.DIRTY)) {
            // if there is at least one dirty guess, the puzzle is dirty
            // Select the first dirty guess
            this.guessId = this.guesses.findIndex(guess => guess.state === FUTOSHIKI_STATE.DIRTY);
            return FUTOSHIKI_SOLUTION.NOT_YET_SOLVED;
        }
        // All guesses are solved
        // Select the first guess
        this.#guessId = 0;
        const solvedGuesses = states.filter(state => state === FUTOSHIKI_STATE.SOLVED);
        return solvedGuesses.length === 1 ? FUTOSHIKI_SOLUTION.UNIQUE : FUTOSHIKI_SOLUTION.MULTI;
    }
    // Set the possible values for each cell (initialisation)
    setPossibleValues() {
        Object.values(this.futoshiki.cells)
            .filter(cell => !cell.isGiven)
            .forEach(cell => {
            // The possible values are between
            cell.values = Array.from({ length: this.futoshiki.size }, (_, i) => i + 1);
        });
    }
    // Remove existing values from the row and column
    // This must be run at the beginning of the resolution
    filterValuesByRowAndColumm() {
        Object.values(this.futoshiki.cells)
            .filter(cell => !cell.isGiven)
            .forEach(cell => {
            // Remove all the given values that are in the same row
            this.futoshiki.getRow(cell.y)
                .filter(c => c !== cell && c.value !== null)
                .forEach(c => {
                cell.removeValue(c.value);
            });
            // Remove all the values that are in the same column
            this.futoshiki.getColumn(cell.x)
                .filter(c => c !== cell && c.value !== null)
                .forEach(c => {
                cell.removeValue(c.value);
            });
        });
    }
    // Set the possible values for each cell
    // if it's the only cell that can have a value in a row or column, set the value
    filterUniquePossibility() {
        // 1- go through all the cells
        // 2- for each value in the cell, check if it's the only cell that can have this value in the row or column
        // 3- if it's the case, set the value
        // Rows
        for (let y = 0; y < this.futoshiki.size; y++) {
            this.filtertUniquePossibilityInCells(this.futoshiki.getRow(y));
        }
        // Columns
        for (let x = 0; x < this.futoshiki.size; x++) {
            this.filtertUniquePossibilityInCells(this.futoshiki.getColumn(x));
        }
    }
    filtertUniquePossibilityInCells(cells) {
        for (let value = 1; value <= this.futoshiki.size; value++) {
            const cellsWithValue = cells
                .filter(cell => !cell.isGiven)
                .filter(cell => cell.values.includes(value));
            if (cellsWithValue.length === 1) {
                cellsWithValue[0].values = [value];
            }
        }
    }
    filterChains() {
        // 1. go through each cells
        // 2. if the cell has multiple values, check if it has lesser or greater cells (means it's part of a chain)
        // 3. this cell can only have the values that are
        // 		- if lesser, it's less than the max value
        // 		- if greater, it's greater than the min value
        // this.logCellsValues()
        Object.values(this.futoshiki.cells)
            // only cells with multiple values
            .filter(cell => cell.values.length > 1)
            // go through each cell
            .forEach(cell => {
            cell.lesserThan.forEach(key => {
                const c = this.futoshiki.cells[key];
                // cell is lesser than c
                // => remove all values from cell that are greater or equal to the values of c
                const maxValue = Math.max(...c.values);
                cell.values = cell.values.filter(value => value < maxValue);
            });
            cell.greaterThan.forEach(key => {
                const c = this.futoshiki.cells[key];
                // cell is greater than c
                // => remove all values from cell that are lesser or equal to the values of c
                const minValue = Math.min(...c.values);
                cell.values = cell.values.filter(value => value > minValue);
            });
        });
    }
    filterPairs() {
        // for each rows and for each cols,
        // - find the pairs of cells that have the same two values
        // - all the other cells in the row/column cannot have these values
        // - remove the values from the other cells
        // Rows
        for (let y = 0; y < this.futoshiki.size; y++) {
            this.filterPairsInCells(this.futoshiki.getRow(y));
        }
        // Columns
        for (let x = 0; x < this.futoshiki.size; x++) {
            this.filterPairsInCells(this.futoshiki.getColumn(x));
        }
    }
    filterPairsInCells(cells) {
        // for each pair of cells
        for (let i = 0; i < cells.length; i++) {
            for (let j = i + 1; j < cells.length; j++) {
                const cell1 = cells[i];
                const cell2 = cells[j];
                if (cell1.values.length === 2 && cell2.values.length === 2 && cell1.values.every(value => cell2.values.includes(value))) {
                    // the two cells have the same two values
                    // remove these values from the other cells
                    cells
                        .filter(cell => cell !== cell1 && cell !== cell2)
                        .forEach(cell => {
                        cell.removeValues(cell1.values);
                    });
                }
            }
        }
    }
}
