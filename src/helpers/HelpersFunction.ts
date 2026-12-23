// function randomArray(arr: any[], number?: number): any[] {
// 	if (number === undefined) {
// 		number = 1
// 	}
//
// 	// Return a clone array
// 	if (arr.length <= 0) {
// 		return Object.values(arr)
// 	}
//
// 	// Randomize the array and return the n first elements.
// 	return shuffleArray(arr).slice(0, number);
// }
//
/**
 * Gives one item of a list, chosen at random (every item has the same chance). The list is not changed.
 *
 * @param arr - the list
 * @returns an item of the list
 * @throws Error if the list is empty
 */
export function randomItem<T>(arr: T[]): T {
    if (arr.length === 0) throw new Error('Cannot get a random item from an empty array.')

    return arr[Math.floor(Math.random() * arr.length)]
}


/**
 * Gives the items of a list in a random order (Fisher-Yates algorithm). The list is not changed: the result is a copy.
 *
 * @param arr - the list
 * @returns a new list, shuffled
 */
export function shuffleArray<T>(arr: T[]): T[] {

    // The Fisher-Yates algorithm
    let shuffleArray: T[] = Object.values(arr)

    for (let i = shuffleArray.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        const temp = shuffleArray[i]
        shuffleArray[i] = shuffleArray[j]
        shuffleArray[j] = temp
    }

    return shuffleArray
}

/**
 * Gives the items of a list in a random order, where a higher weight puts an item earlier more often (an item of
 * weight 3 comes before an item of weight 1 about three times out of four). The list is not changed.
 *
 * @param arr - the list
 * @param weight - gives the weight of an item: a finite number above 0
 * @returns a new list, sorted by weighted chance
 * @throws Error if a weight is not a finite number above 0
 */
export function shuffleWeighted<T>(arr: T[], weight: (item: T) => number): T[] {
    const decorated = arr.map(value => {
        const w = weight(value)

        if(!Number.isFinite(w) || w<=0) throw new Error(`The weight ( ${w} ) is not valid`)

        return {value, key: Math.random() ** (1 / w)}
    })

    decorated.sort((a, b) => b.key - a.key)

    return decorated.map(item => item.value)
}