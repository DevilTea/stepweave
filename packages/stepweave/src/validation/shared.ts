import type { ErrorOf, Step } from '../index'
import type { Issues } from '../validation-authoring'

export type ValidationChild = Step<unknown, unknown, Issues<unknown>>
type IssueCause<E> = E extends Issues<infer C> ? C : never
export type Cause<S> = IssueCause<ErrorOf<S>>

// Unconfigured argument families use an open array; the never gate admits every compatible receiver.
// A configured tuple retains the actual search type (including unknown or a union).
export type SearchArgument<A extends readonly unknown[]> = number extends A['length'] ? never : A[0]
// AtArgs intersects an open array with the configured tuple. Guard omitted slots before indexing.
export type OptionalSecond<A extends readonly unknown[]> = A extends readonly [unknown] ? undefined : A[1]
