import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NeverFailure { neverAccepted: { value: unknown } }
interface NeverContract extends ValidationContract { input: unknown, output: never, failures: NeverFailure }
const neverFactory = /* @__PURE__ */ defineValidationStepFactory('never', { mode: 'sync' })
	.description('Reject every value')
	.contract<NeverContract>()
	.failureDocs({ neverAccepted: { description: 'No value is accepted' } })
	.implement(({ step }) => () => step(({ value, fail }) => fail('neverAccepted', { value })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like number and string.
export const never = /* @__PURE__ */ bindInternalLeafHelpers(neverFactory)
