import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface UlidFailure<V> { notUlid: { value: V } }
interface UlidContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: UlidFailure<this['currentInput']>
}
const ulidFactory = /* @__PURE__ */ defineValidationStepFactory('ulid', { mode: 'sync' })
	.description('ULID text')
	.contract<UlidContract>()
	.failureDocs({ notUlid: { description: 'Expected ulid text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/i.test(value) ? success(value) : fail('notUlid', { value })))
	.build()
export const ulid = /* @__PURE__ */ bindInternalLeafHelpers(ulidFactory)
