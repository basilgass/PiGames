export declare class FutoshikiCell {
    #private;
    constructor(x: number, y: number, size: number, value?: number);
    get x(): number;
    get key(): string;
    get y(): number;
    get size(): number;
    get isGiven(): boolean;
    set isGiven(value: boolean);
    get value(): number;
    set value(value: number);
    get values(): number[];
    set values(value: number[]);
    get guesses(): number[];
    get lesserThan(): string[];
    set lesserThan(value: string[]);
    get greaterThan(): string[];
    set greaterThan(value: string[]);
    get isDirty(): boolean;
    set isDirty(value: boolean);
    hasConstraint(): boolean;
    setToNull(): void;
    reset(): void;
    removeValue(value: number): void;
    removeValues(values: number[]): void;
    clone(): FutoshikiCell;
    copy(cell: FutoshikiCell): this;
}
//# sourceMappingURL=FutoshikiCell.d.ts.map