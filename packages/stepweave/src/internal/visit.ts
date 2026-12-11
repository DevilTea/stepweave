import type { Result } from './core'
import { failure, success } from './core'

export type NonEmpty<T> = readonly [T, ...T[]]
export type Policy = 'fail-fast' | 'collect-all'
export function requirePolicy(policy: unknown): asserts policy is Policy {
	if (policy !== 'fail-fast' && policy !== 'collect-all')
		throw new TypeError('Invalid collection policy')
}
export type VisitResult<E> = Result<void, NonEmpty<E>>
function finish<E>(errors: [E, ...E[]] | undefined): VisitResult<E> {
	return errors ? failure(errors) : success(undefined)
}
// Positional traversal over a finite bound, without allocating entries.
export function visitIndexed<E>(length: number, visit: (index: number) => Result<void, E>, policy: Policy = 'fail-fast'): VisitResult<E> {
	let errors: [E, ...E[]] | undefined
	for (let i = 0; i < length; i++) {
		const r = visit(i)
		if (!r.ok) {
			if (policy === 'fail-fast')
				return failure([r.error])
			if (errors)
				errors.push(r.error)
			else
				errors = [r.error]
		}
	}
	return finish(errors)
}
