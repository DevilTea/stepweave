import type { Failure } from '../index'
import type { Issues } from '../validation-authoring'
import { failure } from '../index'
import { issue } from '../validation-authoring'

// Same native projected own-Failure representation as the validation
// authoring adapter. Only private trusted semantic kernels call this.
export function projectedFailure<K extends string, P>(code: K, payload: P): Failure<Issues<{ code: K, payload: P }>> {
	return failure(issue({ code, payload }))
}
