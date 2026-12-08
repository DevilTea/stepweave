import type { ErrorOf, Step } from '../index'
import type { Issues } from '../validation-authoring'

export type ValidationChild = Step<unknown, unknown, Issues<unknown>>
type IssueCause<E> = E extends Issues<infer C> ? C : never
export type Cause<S> = IssueCause<ErrorOf<S>>
