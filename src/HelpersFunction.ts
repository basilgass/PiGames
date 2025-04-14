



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


export function shuffleArray(arr: any[]): any[] {
	// The Fisher-Yates algorithm
	let shuffleArray = Object.values(arr)
	for (let i = shuffleArray.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		const temp = shuffleArray[i];
		shuffleArray[i] = shuffleArray[j];
		shuffleArray[j] = temp;
	}

	return shuffleArray;
}
