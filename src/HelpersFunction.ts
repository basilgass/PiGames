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
export function randomItem(arr: any[]): any {
    if (arr.length === 0) return null

    return arr[Math.floor(Math.random() * arr.length)]
}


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

export function shuffleWeighted<T>(arr: T[], weight: (item: T) => number): T[] {
    const decorated = arr.map(value => {
        const w = weight(value)

        if(!Number.isFinite(w) || w<=0) throw new Error(`The weight ( ${w} ) is not valid`)

        return {value, key: Math.random() ** (1 / w)}
    })

    decorated.sort((a, b) => b.key - a.key)

    return decorated.map(item => item.value)
}