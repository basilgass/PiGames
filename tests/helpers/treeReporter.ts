import {DefaultReporter} from "vitest/node"

/**
 * Prints the tree of the tests (like the `tree` reporter), without the details of the failures.
 *
 *   npx vitest tests/bits.test.ts --reporter=./tests/helpers/treeReporter.ts
 */
export default class TreeWithoutErrorsReporter extends DefaultReporter {
    protected override verbose = true
    override renderSucceed = true

    constructor(...args: ConstructorParameters<typeof DefaultReporter>) {
        super(...args)

        // The failures are already visible in the tree (×): skip the long list of errors printed at the end.
        // `printErrorsSummary` is private in the type declarations of Vitest, but it exists at runtime.
        Object.assign(this, {printErrorsSummary: () => undefined})
    }
}
