import type { Definition, ErrorOf, Input, Output, Result } from './core'
import { requireOwnedStep } from './core'

// Private, configured semantic recipes. No operation-name dispatch, public
// Definition params, source parsing, or registration by user factories.
export type LowerableStep = Parameters<typeof requireOwnedStep>[0] & { readonly mode: 'sync', readonly channel: 'success' }
export type ValueExecutor<I, O, E> = (input: I) => Result<O, E>
export interface LoweringContext {
	child: <S extends LowerableStep>(step: S) => ValueExecutor<Input<S>, Output<S>, ErrorOf<S>> | undefined
}
type ErasedExecutor = ValueExecutor<unknown, unknown, unknown>
type Recipe = (context: LoweringContext) => ErasedExecutor | undefined
// Explicit internal research capture, before schema construction. The packed
// public entry points never activate it; previously built graphs fall back.
let recipes: WeakMap<Definition, Recipe> | undefined
export function enableLoweringCapture(): void {
	recipes ??= new WeakMap()
}

// A recipe must emit a fresh Result owned by the configured Step. The checked
// plan relies on that identity when verifying projected Failure provenance.
export function registerLowering<S extends LowerableStep>(step: S, recipe: (context: LoweringContext) => ValueExecutor<Input<NoInfer<S>>, Output<NoInfer<S>>, ErrorOf<NoInfer<S>>> | undefined): S {
	// A trusted built-in attaches its recipe only after configuration. The
	// exact immutable Definition identity, not its readable name, is the key.
	if (!recipes)
		return step
	requireOwnedStep(step)
	if (recipes.has(step.definition))
		throw new TypeError('Duplicate lowering recipe')
	recipes.set(step.definition, recipe as Recipe)
	return step
}
export function getLowering(definition: Definition): Recipe | undefined {
	return recipes?.get(definition)
}
