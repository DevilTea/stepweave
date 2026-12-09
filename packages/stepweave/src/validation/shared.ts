import type { ErrorOf, Pipeline, Step } from '../index'
import type { DependentView } from '../internal/core'
import type { Issues } from '../validation-authoring'
import { requireOwnedStep } from '../internal/core'
import { isOwnedPipeline } from '../internal/pipeline'

export type ValidationChild<O = unknown, C = unknown> = Step<unknown, O, Issues<C>> | Pipeline<unknown, O, Issues<C>, 'sync'> | DependentView<unknown, O, Issues<C>, 'sync'>
export type ChildStep<S> = S extends Pipeline<infer I, infer O, infer E, infer M> ? Step<I, O, E, M> : S extends DependentView<unknown, unknown, Issues<unknown>, 'sync'> ? ReturnType<S['forInput']> : S
export function normalizeValidationChild<O, C>(child: ValidationChild<O, C>): Step<unknown, O, Issues<C>> {
	if (isOwnedPipeline(child))
		return (child as Pipeline<unknown, O, Issues<C>, 'sync'>).asStep()
	const step = child as Step<unknown, O, Issues<C>> | DependentView<unknown, O, Issues<C>, 'sync'>
	requireOwnedStep(step)
	return step.forInput ? step.forInput() : step
}
type IssueCause<E> = E extends Issues<infer C> ? C : never
export type Cause<S> = IssueCause<ErrorOf<ChildStep<S>>>

// Unconfigured argument families use an open array; the never gate admits every compatible receiver.
// A configured tuple retains the actual search type (including unknown or a union).
export type SearchArgument<A extends readonly unknown[]> = number extends A['length'] ? never : A[0]
// AtArgs intersects an open array with the configured tuple. Guard omitted slots before indexing.
export type OptionalSecond<A extends readonly unknown[]> = A extends readonly [unknown] ? undefined : A[1]
