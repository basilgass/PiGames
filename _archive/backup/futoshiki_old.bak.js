export class Futoshiki {
    _solveSolutions;
    // private _guessId: number
    _saves;
    _generateSteps;
    _solveSteps;
    _size;
    _futoshiki;
    _constrains;
    constructor(size) {
        this._size = size;
        this._initialize();
        return this;
    }
    get code() {
        const values = this.cells
            .filter(cell => cell.default !== null)
            .map(cell => `[${cell.col},${cell.row},${cell.default}]`).join(','), constraints = this.cells
            .filter(cell => cell.lesserThan.length > 0)
            .map(cell => cell.lesserThanCode).join(',');
        return `new Futoshiki(${this._size})${values !== "" ? `.addValues([${values})]` : ''}${constraints !== "" ? `.addConstraints([${constraints}])` : ""}`;
    }
    get contradictions() {
        return this._checkForContradictions();
    }
    get generateSteps() {
        return this._generateSteps;
    }
    get solveSteps() {
        return this._solveSteps;
    }
    get size() {
        return this._size;
    }
    get futoshiki() {
        return this._futoshiki;
    }
    get constrains() {
        return this._constrains;
    }
    get cells() {
        return Object.values(this._futoshiki);
    }
    get rows() {
        let arr = [];
        for (let i = 0; i < this._size; i++) {
            arr.push(this.getCellsInARow(i));
        }
        return arr;
    }
    get cols() {
        let arr = [];
        for (let i = 0; i < this._size; i++) {
            arr.push(this.getCellsInAColumn(i));
        }
        return arr;
    }
    getCell(col, row) {
        return this.cells.filter(c => c.row === row && c.col === col)[0];
    }
    addValue(col, row, value, isDefault) {
        // console.log(col, row, value, isDefault)
        if (isDefault) {
            this._futoshiki[`${col}:${row}`].default = value;
        }
        else {
            this._futoshiki[`${col}:${row}`].value = value;
        }
        return this;
    }
    addValues(values, isDefault) {
        for (let value of values) {
            this.addValue(...value, isDefault);
        }
        return this;
    }
    addConstraint(A, B) {
        // This is only for display
        let constraintKey = this.makeConstraintKey(...A, ...B);
        // Set the constraint key by value (and it's the "default" values)
        this._constrains[constraintKey.key] = constraintKey.sign;
        // This can be generated automatically.
        const keyA = this.makeCellKey(...A), keyB = this.makeCellKey(...B);
        this._futoshiki[keyA].setLesserThan(keyB);
        this._futoshiki[keyB].setGreaterThan(keyA);
        return this;
    }
    addConstraints(values) {
        for (let constrain of values) {
            this.addConstraint([constrain[0], constrain[1]], [constrain[2], constrain[3]]);
        }
        return this;
    }
    toggleSuggestion(col, row, value) {
        this.toggleSuggestionByKey(this.makeCellKey(col, row), value);
    }
    toHtml() {
        // Build the display, in a table structure.
        let tr = [];
        for (let tblRow = 0; tblRow < this._size * 2 - 1; tblRow++) {
            // create a new tow
            let td = [];
            for (let tblCol = 0; tblCol < this._size * 2 - 1; tblCol++) {
                // create a new cell
                if (tblRow % 2 === 0 && tblCol % 2 === 0) {
                    // it's a number cell
                    const row = tblRow / 2, col = tblCol / 2;
                    td.push(`<td class="futoshiki-cell" data-row="${row}" data-col="${col}"><div>${this._futoshiki[`${col}:${row}`].value ? "" : this.suggestionDiv(col, row)}${this._futoshiki[`${col}:${row}`].value ?? ""}</div></td>`);
                }
                else {
                    // It's a constraint or a corner.
                    if (tblRow % 2 === 1 && tblCol % 2 === 1) {
                        td.push(`<td class="futoshiki-corner"></td>`);
                    }
                    if (tblRow % 2 === 0 && tblCol % 2 === 1) {
                        // Get the constraint: same row, adjacent columns
                        const row = tblRow / 2, col = (tblCol - 1) / 2;
                        const leftCell = this.getCell(col, row), rightCell = this.getCell(col + 1, row);
                        let sign = "";
                        if (leftCell.isLesserThan(rightCell)) {
                            sign = CONSTRAINT_VALUES.lesser;
                        }
                        else if (leftCell.isGreaterThan(rightCell)) {
                            sign = CONSTRAINT_VALUES.greater;
                        }
                        td.push(`<td class="futoshiki-constraint-v ${sign}"></td>`);
                    }
                    if (tblRow % 2 === 1 && tblCol % 2 === 0) {
                        // get the contraint: same col, adjacent rows
                        const row = (tblRow - 1) / 2, col = tblCol / 2;
                        const topCell = this.getCell(col, row), bottomCell = this.getCell(col, row + 1);
                        let sign = "";
                        if (topCell.isLesserThan(bottomCell)) {
                            sign = CONSTRAINT_VALUES.lesser;
                        }
                        else if (topCell.isGreaterThan(bottomCell)) {
                            sign = CONSTRAINT_VALUES.greater;
                        }
                        td.push(`<td class="futoshiki-constraint-h ${sign}"></td>`);
                    }
                }
            }
            tr.push(td);
        }
        // set the html to the dic.
        return `<table class="futoshiki">${tr.map(row => `<tr>${row.join("\n")}</tr>`).join("\n")}</table>`;
    }
    getCellValue(col, row) {
        const key = this.makeCellKey(col, row);
        return this.getCellValueByKey(key);
    }
    save(name) {
        this._saves[name] = {};
        this.cells.forEach(cell => {
            this._saves[name][cell.cellKey] = {
                default: cell.default,
                value: cell.userValue,
                lesserThan: [...cell.lesserThan],
                greaterThan: [...cell.greaterThan],
                suggestions: [...cell.suggestion]
            };
        });
    }
    restore(name) {
        if (this._saves[name] === undefined) {
            return false;
        }
        for (const [key, cell] of Object.entries(this._saves[name])) {
            this._futoshiki[key].value = cell.value;
            this._futoshiki[key].default = cell.default;
            this._futoshiki[key].greaterThan = [...cell.greaterThan];
            this._futoshiki[key].lesserThan = [...cell.lesserThan];
            this._futoshiki[key].suggestion = [...cell.suggestions];
        }
        return true;
    }
    generate(size) {
        // Initialize the value.s
        this._size = size;
        this._initialize();
        // Generate the values
        this._generateValues();
        // Generate the signs
        this._generateSigns();
        // Store the solution values.
        this.save('solution');
        this._generateSteps['solution'] = this.toHtml();
        // Make a first initialisation (and save it to "init" key)
        this._generateInit();
        // Try to see if it's solvable.
        let initLoop = 0;
        while (!this.isSolvable('solution') && initLoop < 100) {
            this._generateInit();
            initLoop++;
        }
        // Restore the before solving.
        // this.restore('init')
        this._generateSteps['init'] = this.toHtml();
        // Reduce the number of given elements => increase difficulty.
        this._generateOptimize();
        // console.log(`Generation: optimization count = ${optimizeCount}`)
        this._generateSteps['optimized'] = this.toHtml();
        return false;
    }
    solve(init = true) {
        /*
        Solving process
        1. reduce by value and orphan suggestion
        2. if not solved, make a guess
        3. back to 1.
         */
        // Store the solve steps.
        if (init) {
            // Reset the solve steps
            this._solveSteps = [this.toHtml()];
            // Set the new guess ID
            // this._guessId = 0
            // Set all suggestion to default.
            this._initSolveSugestion();
            // Number of found solution
            this._solveSolutions = 0;
        }
        return this._solveLoop(0);
    }
    isSolved() {
        const errors = this._checkForContradictions();
        return {
            result: errors.length === 0 && this.isFilled(),
            contradictions: errors
        };
    }
    isFilled() {
        return this.cells.every(cell => cell.value);
    }
    isSolvable(restoreKeyOnUnsolvable) {
        const keySolvable = 'save_temp', keyUnSolvable = restoreKeyOnUnsolvable ?? 'save_temp';
        this.save(keySolvable);
        const result = this.solve();
        if (result) {
            this.restore(keySolvable);
        }
        else {
            this.restore(keyUnSolvable);
        }
        if (this._saves['save_temp'] !== undefined) {
            delete this._saves['save_temp'];
        }
        return result;
    }
    _initialize() {
        this._futoshiki = {};
        this._constrains = {};
        this._solveSteps = [];
        this._generateSteps = {};
        this._saves = {};
        // Build the main futoshiki variable
        for (let row = 0; row < this._size; row++) {
            for (let col = 0; col < this._size; col++) {
                this._futoshiki[this.makeCellKey(col, row)] = new FutoshikiCell(col, row, this._size, null);
            }
        }
    }
    _generateInit() {
        // Remove a number of variables values.
        const ratio = 0.75;
        let numberOfRemovedItems = 0;
        this.cells.forEach(cell => {
            if (Math.random() < ratio) {
                // Remove a value
                cell.default = null;
                numberOfRemovedItems++;
            }
            cell.greaterThan.forEach(cellKey => {
                if (Math.random() < ratio) {
                    cell.removeGreaterThan(this._futoshiki[cellKey]);
                    numberOfRemovedItems++;
                }
            });
            cell.lesserThan.forEach(cellKey => {
                if (Math.random() < ratio) {
                    cell.removeLesserThan(this._futoshiki[cellKey]);
                    numberOfRemovedItems++;
                }
            });
        });
        this.save('init');
        // console.log('Removed items: ', numberOfRemovedItems)
    }
    _getCellsWithValues() {
        return this.cells
            .filter(cell => cell.default !== null || cell.lesserThan.length > 0 || cell.greaterThan.length > 0);
    }
    _generateOptimize() {
        // Go through each cell with a value or a constraint
        // try to remove this item and see if it can still be solved.
        // if solve===true, make a new optimization
        // it solve===false, mark it as excluded and continue optimization.
        // Save before trying to optimize.
        this.save(`optimize`);
        console.log(this.code);
        // Get all cells with a particular value
        let cellsWithValues = this._getCellsWithValues(), valuesToTest = [];
        // Extract the values in a key list
        // cellKey@value
        cellsWithValues.forEach(cell => {
            let items = [cell.default, ...cell.lesserThan]
                .filter(x => x !== null)
                .map(x => `${cell.cellKey}@${x}`);
            valuesToTest = valuesToTest.concat(...items);
        });
        // Randomize the list
        valuesToTest = shuffleArray(valuesToTest);
        valuesToTest.forEach(keyValue => {
            console.log(keyValue);
            const [key, value] = keyValue.split('@');
            // Save the optimize test.
            this.save(`optimize-test-${keyValue}`);
            // Get the cell
            const cell = this._futoshiki[key];
            // Remove the value.
            if (value.includes(':')) {
                // It's a greater/lesser value
                cell.removeGreaterThan(this._futoshiki[value]);
                cell.removeLesserThan(this._futoshiki[value]);
            }
            else {
                // It's a number
                this._futoshiki[cell.cellKey].default = null;
            }
            // Check if it's solvable
            // If it is solved, keep the modification
            // if it is unsolvable, restore the modification
            this.isSolvable(`optimize-test-${keyValue}`);
        });
        return false;
    }
    _generateValues() {
        // Init the values
        this.cells.forEach(cell => cell.reset);
        // Fill the Index with values
        // - for a cell, find all previous cells (left and above) and remove the availability.
        let pos = 0, maxBacktracking = 0;
        while (pos < this._size && maxBacktracking < 500) {
            this.getCellsInARow(pos).forEach(cell => {
                if (cell.default === null) {
                    // Get all cells above and on the right.
                    const existingValues = this.cells.filter(searchCell => {
                        return (searchCell.row === cell.row && searchCell.col < cell.col) || // same line or same col
                            (searchCell.col === cell.col && searchCell.row < cell.row);
                    }).map(searchCell => searchCell.default);
                    const values = this.makeAvailableValues().filter(x => existingValues.indexOf(x) === -1);
                    if (values.length > 0) {
                        cell.default = randomItem(values);
                    }
                }
            });
            // Check if the row was filled
            if (this.getCellsInARow(pos).some(cell => cell.default === null)) {
                // If not all element where filled, try another solution.
                this.getCellsInARow(pos - 1).forEach(cell => cell.default = null);
                this.getCellsInARow(pos).forEach(cell => cell.default = null);
                pos--;
            }
            else {
                pos++;
            }
            maxBacktracking++;
        }
        return true;
    }
    _generateSigns() {
        this.cells.forEach(cell => {
            this.getAdjacentCells(cell).forEach(adjacentCell => {
                if (adjacentCell.default > cell.default) {
                    this.addConstraint([cell.col, cell.row], [adjacentCell.col, adjacentCell.row]);
                }
            });
        });
        return true;
    }
    makeAvailableValues() {
        return [...Array(this._size).keys()].map(x => x + 1);
    }
    toggleSuggestionByKey(key, value) {
        this._futoshiki[key].toggleSuggestion(value);
    }
    _initSolveSugestion() {
        for (let key in this._futoshiki) {
            this._futoshiki[key].fillSuggestion();
        }
    }
    _solveWithGuess(numberOfSuggestion) {
        // Find the first cell with <numberOfSuggestion> suggestion and choose the first and check until there is a contradiction
        const guessCells = this.cells.filter(cell => cell.suggestion.length === numberOfSuggestion);
        let solutionsCount = 0;
        // A corresponding cell (with the correct number of suggestion) has been found.
        let guessSteps = 0;
        if (guessCells.length > 0) {
            // Grab the first corresponding cell
            const guessCell = guessCells[0];
            // Go through each remaining solution and try to
            // 1. find a contradiction
            // 2. determine as unresolvable
            // 3. find a solution.
            // Make steps.
            this.generateSteps[`guess-${guessCell.cellKey}`] = this.toHtml();
            // Save the futoshiki
            this.save(`guess-${guessCell.cellKey}`);
            guessCell.suggestion.forEach(suggestion => {
                // Restore the guesses.
                this.restore(`guess-${guessCell.cellKey}`);
                this.generateSteps[`guess-restore-${guessCell.cellKey}-${suggestion}`] = this.toHtml();
                // Set the suggestion
                this.futoshiki[guessCell.cellKey].value = suggestion;
                // Try to solve using the normal way.
                try {
                    let solved = this._solveLoop();
                    // let solved = this._solveLoop(numberOfSuggestion)
                    if (solved) {
                        solutionsCount++;
                    }
                }
                catch (error) {
                }
                guessSteps++;
                this.generateSteps[`guess-${guessCell.cellKey}-${suggestion}`] = this.toHtml();
            });
            this.restore(`guess-${guessCell.cellKey}`);
        }
        return solutionsCount === 1;
    }
    // @ts-ignore
    _solveLoop(iteration) {
        // There is already more than one solution. It is not solvable
        if (this._solveSolutions > 1) {
            return false;
        }
        let wasModified = true, loopCount = 0, check = this._solveToString();
        while (wasModified && loopCount < 10000) {
            // For every known value, remove the suggestion in row and col
            this._solveReduceSuggestionByValue();
            // For every cell with a greater / lower than other cell, modify the suggestion.
            if (this._solveReduceSuggestionByAdjacent()) {
                // Clean every values, only if there where any modifications.
                this._solveReduceSuggestionByValue();
            }
            // On a row or a column, check if a suggestion value is only in one cell.
            if (this._solveFindOrphanValueInSuggestion(this.rows)) {
                this._solveReduceSuggestionByValue();
            }
            if (this._solveFindOrphanValueInSuggestion(this.cols)) {
                this._solveReduceSuggestionByValue();
            }
            // Build the "checking string"
            const checkCurrent = this._solveToString();
            wasModified = checkCurrent !== check;
            // Store the current check status
            check = checkCurrent;
            loopCount++;
        }
        // A solution is found
        if (this.isSolved().result) {
            this._solveSolutions++;
            this.generateSteps[`solution-${this._solveSolutions}`] = this.toHtml();
            return this._solveSolutions === 1;
        }
        else {
            // The Index is not yet solved. We need to make some guesses.
            return this._solveWithGuess(2);
        }
    }
    _solveToString() {
        let str = [];
        this.cells.forEach(cell => {
            str.push(cell.value ? `v${cell.value}` : cell.suggestion.join(","));
        });
        return str.join(";");
    }
    _checkForContradictions() {
        let contradictionArray = [];
        // Detect if two same value are in the same row.
        this.rows.forEach((lineCells, index) => {
            const lineValues = lineCells
                .map(cell => cell.value)
                .filter(value => value > 0);
            if (lineValues.length !== new Set(lineValues).size) {
                contradictionArray.push(`contradiction in line ${index + 1}`);
            }
        });
        // Detect if two same value are in the same column.
        this.cols.forEach((lineCells, index) => {
            const lineValues = lineCells
                .map(cell => cell.value)
                .filter(value => value > 0);
            if (lineValues.length !== new Set(lineValues).size) {
                contradictionArray.push(`contradiction in column ${index + 1}`);
            }
        });
        // Detect if a cell has no value and no suggestion.
        this.cells.forEach(cell => {
            if (cell.value === null && cell.default === null && cell.suggestion.length === 0) {
                contradictionArray.push(`contradiction in cell ${cell.cellKey}: no value possible`);
            }
        });
        // Detect if a cell is correctly greater or lesser than another cell.
        this.cells.forEach(cell => {
            if (cell.value) {
                cell.lesserThan.forEach(c => {
                    if (this.futoshiki[c].value) {
                        if (cell.value > this.futoshiki[c].value) {
                            contradictionArray.push(`contradiction in cell ${cell.value} (${cell.cellKey}) - it's not lesser than ${this.futoshiki[c].value} (${c})`);
                        }
                    }
                });
                cell.greaterThan.forEach(c => {
                    if (this.futoshiki[c].value) {
                        if (cell.value < this.futoshiki[c].value) {
                            contradictionArray.push(`contradiction in cell ${cell.value} (${cell.cellKey}) - it's not greater than ${this.futoshiki[c].value} (${c})`);
                        }
                    }
                });
            }
        });
        return contradictionArray;
    }
    _solveReduceSuggestionByValue() {
        const check = this._solveToString();
        // This loop must be done until there is no more changes.
        for (let cell of this.cells) {
            // There is a value (default or given)
            if (cell.value !== null) {
                // Remove the cell value to all orthogonal cells suggestion.
                this.getOrthogonalCells(cell, true)
                    .forEach(c => {
                    c.removeSuggestion(cell.value);
                    c.simplifySuggestion();
                });
            }
        }
        this._solveSteps.push(this.toHtml());
        const hasContradictions = this._checkForContradictions();
        if (hasContradictions.length > 0) {
            throw hasContradictions;
        }
        // If there was any change, redo this script.
        if (check !== this._solveToString()) {
            this._solveReduceSuggestionByValue();
        }
    }
    _solveReduceSuggestionByAdjacent() {
        let changes = false;
        for (let cell of this.cells) {
            this.getAdjacentCells(cell)
                .forEach(c => {
                if (cell.lesserThan.includes(c.cellKey)) {
                    // Remove the lowest suggestion
                    changes = changes && cell.removeSuggestionGreaterOrEqualTo(c.greatestSuggestion);
                }
                if (cell.greaterThan.includes(c.cellKey)) {
                    changes = changes && cell.removeSuggestionLesserOrEqualTo(c.lowestSuggestion);
                }
                changes = changes && c.simplifySuggestion();
            });
        }
        this._solveSteps.push(this.toHtml());
        const hasContradictions = this._checkForContradictions();
        if (hasContradictions.length > 0) {
            throw hasContradictions;
        }
        return changes;
    }
    _solveFindOrphanValueInSuggestion(linesOfCells) {
        // Detect if there was a modification
        let changes = false;
        // For each line, find cells where a suggestion is the only place.
        linesOfCells.forEach(lineCells => {
            let suggestionCount = {}, dualCount = {};
            lineCells.forEach(cell => {
                // Sort the suggestion
                cell.suggestion.sort();
                // Count the various suggestions
                cell.suggestion.forEach(value => {
                    if (suggestionCount[value]) {
                        suggestionCount[value]++;
                    }
                    else {
                        suggestionCount[value] = 1;
                    }
                });
                // Detect dual suggestion
                if (cell.suggestion.length === 2) {
                    const key = cell.suggestion.join(",");
                    dualCount[key] = (dualCount[key] ?? 0) + 1;
                }
            });
            // Modify single items (but most not be already in the line).
            for (let value in suggestionCount) {
                if (suggestionCount[value] === 1) {
                    // Find the only cell with this value.
                    lineCells.forEach(cell => {
                        if (cell.suggestion.includes(+value)) {
                            cell.value = +value;
                            changes = true;
                        }
                    });
                }
            }
            // Modify dual items
            for (let key in dualCount) {
                if (dualCount[key] === 2) {
                    // These two values are only possible for the two cells. Remove the values from other cells.
                    let values = key.split(',').map(x => +x);
                    lineCells.forEach(cell => {
                        if (!(cell.suggestion.length === 2 && key === cell.suggestion.join(","))) {
                            values.forEach(value => cell.removeSuggestion(value));
                            changes = true;
                        }
                    });
                }
            }
        });
        this._solveSteps.push(this.toHtml());
        return changes;
    }
    suggestionDiv(col, row) {
        let suggestions = this._futoshiki[this.makeCellKey(col, row)].suggestion, div = [];
        for (let i = 0; i < this._size; i++) {
            if (suggestions.indexOf(i + 1) !== -1) {
                div.push(`<div>${i + 1}</div>`);
            }
            else {
                div.push(`<div></div>`);
            }
        }
        return `<div class="futoshiki-cell-suggestion">${div.join("")}</div>`;
    }
    getCellAbove(cell) {
        const cells = this.cells.filter(c => {
            return c.row === cell.row - 1 && c.col === cell.col;
        });
        return cells.length === 1 ? cells[0] : null;
    }
    getCellBelow(cell) {
        const cells = this.cells.filter(c => {
            return c.row === cell.row + 1 && c.col === cell.col;
        });
        return cells.length === 1 ? cells[0] : null;
    }
    getCellLeft(cell) {
        const cells = this.cells.filter(c => {
            return c.row === cell.row && c.col === cell.col - 1;
        });
        return cells.length === 1 ? cells[0] : null;
    }
    getCellRight(cell) {
        const cells = this.cells.filter(c => {
            return c.row === cell.row && c.col === cell.col + 1;
        });
        return cells.length === 1 ? cells[0] : null;
    }
    getCellsInARow(row) {
        return Object.values(this.cells).filter(cell => cell.row === row);
    }
    getCellsInAColumn(col) {
        return Object.values(this.cells).filter(cell => cell.col === col);
    }
    getOrthogonalCells(refCell, excludeReferenceCell) {
        return this.cells.filter(searchCell => {
            if (excludeReferenceCell && searchCell.row === refCell.row && searchCell.col === refCell.col) {
                return false;
            }
            return (searchCell.col === refCell.col || searchCell.row === refCell.row);
        });
    }
    getAdjacentCells(refCell) {
        return [this.getCellAbove(refCell), this.getCellBelow(refCell), this.getCellLeft(refCell), this.getCellRight(refCell)].filter(c => c !== null);
    }
    makeCellKey(col, row) {
        return `${col}:${row}`;
    }
    getCellValueByKey(key) {
        return this._futoshiki[key].value;
    }
    makeConstraintKey(colA, rowA, colB, rowB) {
        if ((rowA < rowB) || (rowA === rowB && colA < colB)) {
            return {
                key: `${this.makeCellKey(colA, rowA)}_${this.makeCellKey(colB, rowB)}`,
                reverse: false,
                sign: CONSTRAINT_VALUES.lesser
            };
        }
        return {
            key: `${this.makeCellKey(colB, rowB)}_${this.makeCellKey(colA, rowA)}`,
            reverse: true,
            sign: CONSTRAINT_VALUES.greater
        };
    }
}
class FutoshikiCell {
    _guesses;
    _size;
    _col;
    _row;
    _default;
    _value;
    _suggestion;
    _greaterThan;
    _lesserThan;
    constructor(col, row, size, dftValue) {
        this._col = col;
        this._row = row;
        this._size = size;
        this.reset();
        // Set default value
        this._default = dftValue ? dftValue : null;
    }
    get guesses() {
        return this._guesses;
    }
    get size() {
        return this._size;
    }
    get col() {
        return this._col;
    }
    get row() {
        return this._row;
    }
    get default() {
        return this._default;
    }
    set default(value) {
        this._default = value;
    }
    get value() {
        if (this._default !== null) {
            return this._default;
        }
        return this._value;
    }
    set value(value) {
        this._value = value;
    }
    get userValue() {
        return this._value;
    }
    get suggestion() {
        return this._suggestion;
    }
    set suggestion(value) {
        this._suggestion = value;
    }
    get greaterThan() {
        return this._greaterThan;
    }
    set greaterThan(value) {
        this._greaterThan = value;
    }
    get lesserThan() {
        return this._lesserThan;
    }
    set lesserThan(value) {
        this._lesserThan = value;
    }
    get cellKey() {
        return `${this._col}:${this._row}`;
    }
    get lowestSuggestion() {
        if (this.value) {
            return this.value;
        }
        if (this._suggestion.length > 0) {
            return Math.min(...this._suggestion);
        }
        return null;
    }
    get greatestSuggestion() {
        if (this.value) {
            return this.value;
        }
        if (this._suggestion.length > 0) {
            return Math.max(...this._suggestion);
        }
        else {
        }
        return null;
    }
    get lesserThanCode() {
        return this.lesserThan.map(lt => {
            const [col, row] = lt.split(':');
            return `[${this.col},${this.row},${col},${row}]`;
        }).join(",");
    }
    guessStore(id) {
        this._guesses[id] = {
            value: this.userValue,
            suggestions: [...this.suggestion]
        };
    }
    guessRestore(id) {
        this.value = this._guesses[id].value;
        this.suggestion = [...this._guesses[id].suggestions];
    }
    guessReset(id) {
        this.guessRestore(id);
        delete this._guesses[id];
    }
    reset() {
        this._default = null;
        this._value = null;
        this._suggestion = [];
        this._lesserThan = [];
        this._greaterThan = [];
        this._guesses = {};
    }
    setGreaterThan(cellKey) {
        this._greaterThan.push(cellKey);
    }
    setLesserThan(cellKey) {
        this._lesserThan.push(cellKey);
    }
    removeGreaterThan(cell) {
        const idx = this._greaterThan.indexOf(cell.cellKey);
        if (idx !== -1) {
            this._greaterThan.splice(idx, 1);
            // Remove the corresponding value.
            cell.removeLesserThan(this);
        }
    }
    removeLesserThan(cell) {
        const idx = this._lesserThan.indexOf(cell.cellKey);
        if (idx !== -1) {
            this._lesserThan.splice(idx, 1);
            // Remove the corresponding value
            cell.removeGreaterThan(this);
        }
    }
    isGreaterThan(cell) {
        return this._greaterThan.indexOf(cell.cellKey) !== -1;
    }
    isLesserThan(cell) {
        return this._lesserThan.indexOf(cell.cellKey) !== -1;
    }
    fillSuggestion() {
        this._suggestion = this.value === null ? [...Array(this._size).keys()].map(x => x + 1) : [];
    }
    emptySuggestion() {
        this._suggestion = [];
    }
    toggleSuggestion(value) {
        const idx = this.suggestion.indexOf(value);
        if (idx === -1) {
            this._suggestion.push(value);
        }
        else {
            this._suggestion.splice(idx, 1);
        }
    }
    addSuggestion(value) {
        // Make sure it's not already in there.
        this._suggestion = [...new Set([...this._suggestion, value])];
    }
    removeSuggestion(value) {
        const idx = this.suggestion.indexOf(value);
        if (idx !== -1) {
            this._suggestion.splice(idx, 1);
            return true;
        }
        return false;
    }
    hasValueOrConstrain() {
        return this.value !== null || this.lesserThan.length > 0 || this.greaterThan.length > 0;
    }
    removeSuggestionGreaterOrEqualTo(value) {
        const length = this._suggestion.length;
        if (this.value === null) {
            this._suggestion = this._suggestion.filter(x => x < value);
        }
        return this._suggestion.length !== length;
    }
    removeSuggestionLesserOrEqualTo(value) {
        const length = this._suggestion.length;
        if (this.value === null) {
            this._suggestion = this._suggestion.filter(x => x > value);
        }
        return this._suggestion.length !== length;
    }
    simplifySuggestion() {
        if (this._suggestion.length === 1) {
            this.value = this._suggestion[0];
            this._suggestion = [];
            return true;
        }
        return false;
    }
}
var CONSTRAINT_VALUES;
(function (CONSTRAINT_VALUES) {
    CONSTRAINT_VALUES["greater"] = "greater-than";
    CONSTRAINT_VALUES["lesser"] = "lesser-than";
})(CONSTRAINT_VALUES || (CONSTRAINT_VALUES = {}));
function randomArray(arr, number) {
    if (number === undefined) {
        number = 1;
    }
    // Return a clone array
    if (arr.length <= 0) {
        return Object.values(arr);
    }
    // Randomize the array and return the n first elements.
    return shuffleArray(arr).slice(0, number);
}
function randomItem(arr) {
    if (arr.length === 0) {
        return null;
    }
    return randomArray(arr, 1)[0];
}
function shuffleArray(arr) {
    // The Fisher-Yates algorithm
    let shuffleArray = Object.values(arr);
    for (let i = shuffleArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const temp = shuffleArray[i];
        shuffleArray[i] = shuffleArray[j];
        shuffleArray[j] = temp;
    }
    return shuffleArray;
}
