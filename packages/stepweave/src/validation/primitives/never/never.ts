import type { ValidationContract } from '../../../validation-authoring'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NeverFailure { neverAccepted: { value: unknown } }
interface NeverContract extends ValidationContract { input: unknown, output: never, failures: NeverFailure }
export const never = /* @__PURE__ */ defineValidationStepFactory('never', { mode: 'sync' })
	.description('Reject every value')
	.contract<NeverContract>()
	.failureDocs({ neverAccepted: { description: 'No value is accepted' } })
	.implement(({ step }) => () => step(({ value, fail }) => fail('neverAccepted', { value })))
	.build()
