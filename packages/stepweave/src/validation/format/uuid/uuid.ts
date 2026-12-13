import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface UuidFailure<V> { notUuid: { value: V } }
interface UuidContract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: UuidFailure<this['currentInput']>
}
const uuidFactory = /* @__PURE__ */ defineValidationStepFactory('uuid', { mode: 'sync' })
	.description('UUID text')
	.contract<UuidContract>()
	.failureDocs({ notUuid: { description: 'Expected uuid text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/i.test(value) ? success(value) : fail('notUuid', { value })))
	.build()
export const uuid = /* @__PURE__ */ bindInternalLeafHelpers(uuidFactory)
