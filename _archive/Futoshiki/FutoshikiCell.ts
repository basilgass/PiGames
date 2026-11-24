export class FutoshikiCell {
	#x: number
	#y: number
	#values: number[] = [] // allowed valued for this cell, by guessId
	#isGiven: boolean	// the value is default / given value
	#isDirty: boolean = true;
	#size: number;
	#lesserThan: string[] = []
	#greaterThan: string[] = []

	constructor(x: number, y: number, size: number, value?: number) {
		this.#x = x
		this.#y = y
		this.#size = size

		this.reset()
		this.#isGiven = false
		if (value !== undefined) {
			this.#values = [value]
			this.#isGiven = true
		}

		return this
	}

	get x(): number {
		return this.#x;
	}

	get key(): string {
		return `${this.#x},${this.#y}`
	}

	get y(): number {
		return this.#y;
	}

	get size(): number {
		return this.#size
	}

	get isGiven(): boolean {
		return this.#isGiven;
	}

	set isGiven(value: boolean) {
		this.#isGiven = value;
	}

	get value(): number | null{
		if (this.#isGiven) {
			return this.#values[0]
		}

		return this.#values.length === 1 ? this.#values[0] : null
	}

	set value(value: number | null) {
		if (this.#isGiven) throw new Error("The value is given and cannot be changed")

		if (this.#values.length === 1 && this.#values[0] === value) return

		if(value===null) {
			this.setToNull()
		}else{
			this.#values = [value]
		}

		this.#isDirty = true
	}

	get values(): number[] {
		return this.#values;
	}

	set values(value: number[]) {
		if (this.#isGiven) throw new Error("The value is given and cannot be changed")

		// Check if #values and value are the same
		if (this.#values.length === value.length && this.#values.every((v, i) => v === value[i])) {
			return
		}

		this.#values = value
		this.#isDirty = true
	}

	get guesses(): number[] {
		return this.#values
	}

	get lesserThan(): string[] {
		return this.#lesserThan;
	}

	set lesserThan(value: string[]) {
		this.#lesserThan = value;
	}

	get greaterThan(): string[] {
		return this.#greaterThan;
	}

	set greaterThan(value: string[]) {
		this.#greaterThan = value;
	}


	get isDirty(): boolean {
		return this.#isDirty;
	}

	set isDirty(value: boolean) {
		this.#isDirty = value;
	}

	hasConstraint(): boolean {
		return this.#lesserThan.length > 0 || this.#greaterThan.length > 0
	}

	public setToNull(): void {
		this.#values = []
		this.#isGiven = false
	}

	public reset() {
		if (!this.#isGiven) {
			this.#values = []
		}

		this.#isDirty = false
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

	public removeValue(value: number) {
		// If the value is given, don't remove it
		if (this.#isGiven) return

		// Remove the value from the list of values
		if (this.#values.includes(value)) {
			this.#values = this.#values.filter(v => v !== value)
			this.#isDirty = true
		}
	}

	public removeValues(values: number[]) {
		// If the value is given, don't remove it
		if (this.#isGiven) return

		// Remove the value from the list of values
		const lengthBefore = this.#values.length
		this.#values = this.#values.filter(v => !values.includes(v))
		this.#isDirty = this.#values.length !== lengthBefore
	}

	public clone(): FutoshikiCell {
		const cell = new FutoshikiCell(this.x, this.y, this.size)

		return cell.copy(this)
	}

	public copy(cell: FutoshikiCell): this {
		// Copy the values
		this.values = [...cell.values]

		// Copy the contraints
		this.greaterThan = [...cell.greaterThan]
		this.lesserThan = [...cell.lesserThan]

		// Copy the isGiven
		this.isGiven = cell.isGiven

		return this
	}
}
