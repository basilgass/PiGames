export class FutoshikiCell {
    #x;
    #y;
    #values = []; // allowed valued for this cell, by guessId
    #isGiven; // the value is default / given value
    #isDirty = true;
    #size;
    #lesserThan = [];
    #greaterThan = [];
    constructor(x, y, size, value) {
        this.#x = x;
        this.#y = y;
        this.#size = size;
        this.reset();
        if (value !== undefined) {
            this.#values = [value];
            this.#isGiven = true;
        }
        return this;
    }
    get x() {
        return this.#x;
    }
    get key() {
        return `${this.#x},${this.#y}`;
    }
    get y() {
        return this.#y;
    }
    get size() {
        return this.#size;
    }
    get isGiven() {
        return this.#isGiven;
    }
    set isGiven(value) {
        this.#isGiven = value;
    }
    get value() {
        if (this.#isGiven) {
            return this.#values[0];
        }
        return this.#values.length === 1 ? this.#values[0] : null;
    }
    set value(value) {
        if (this.#isGiven)
            throw new Error("The value is given and cannot be changed");
        if (this.#values.length === 1 && this.#values[0] === value)
            return;
        this.#values = [value];
        this.#isDirty = true;
    }
    get values() {
        return this.#values;
    }
    set values(value) {
        if (this.#isGiven)
            throw new Error("The value is given and cannot be changed");
        // Check if #values and value are the same
        if (this.#values.length === value.length && this.#values.every((v, i) => v === value[i])) {
            return;
        }
        this.#values = value;
        this.#isDirty = true;
    }
    get guesses() {
        return this.#values;
    }
    get lesserThan() {
        return this.#lesserThan;
    }
    set lesserThan(value) {
        this.#lesserThan = value;
    }
    get greaterThan() {
        return this.#greaterThan;
    }
    set greaterThan(value) {
        this.#greaterThan = value;
    }
    get isDirty() {
        return this.#isDirty;
    }
    set isDirty(value) {
        this.#isDirty = value;
    }
    hasConstraint() {
        return this.#lesserThan.length > 0 || this.#greaterThan.length > 0;
    }
    setToNull() {
        this.#values = [];
        this.#isGiven = false;
    }
    reset() {
        if (!this.#isGiven) {
            this.#values = [];
        }
        this.#isDirty = false;
    }
    // public addGuess(value?: number|number[]|undefined) {
    // 	if (value === undefined) {
    // 		// copy a new list of values
    // 		this.#values.unshift([...this.#values[0]])
    // 	}else if (Array.isArray(value)) {
    // 		// Add the list of values
    // 		this.#values.unshift([...value])
    // 	} else if(typeof value === "number") {
    // 		// Set the value
    // 		this.#values.unshift([value])
    // 	}
    // 	this.#isDirty = true
    // }
    //
    // public removeGuess() {
    // 	// Remove the first list of values
    // 	this.#values.shift()
    // 	if (this.#values.length === 0) throw new Error("No more values")
    // }
    //
    // public moveGuessToEnd() {
    // 	// Move the first list of values to the end of the array
    // 	this.#values.push(this.#values.shift())
    // }
    removeValue(value) {
        // If the value is given, don't remove it
        if (this.#isGiven)
            return;
        // Remove the value from the list of values
        if (this.#values.includes(value)) {
            this.#values = this.#values.filter(v => v !== value);
            this.#isDirty = true;
        }
    }
    removeValues(values) {
        // If the value is given, don't remove it
        if (this.#isGiven)
            return;
        // Remove the value from the list of values
        const lengthBefore = this.#values.length;
        this.#values = this.#values.filter(v => !values.includes(v));
        this.#isDirty = this.#values.length !== lengthBefore;
    }
    clone() {
        const cell = new FutoshikiCell(this.x, this.y, this.size);
        return cell.copy(this);
    }
    copy(cell) {
        // Copy the values
        this.values = [...cell.values];
        // Copy the contraints
        this.greaterThan = [...cell.greaterThan];
        this.lesserThan = [...cell.lesserThan];
        // Copy the isGiven
        this.isGiven = cell.isGiven;
        return this;
    }
}
