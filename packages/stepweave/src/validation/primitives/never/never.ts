import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface NeverFailure { neverAccepted: { value: unknown } }
interface NeverContract extends ValidationContract { input: unknown, output: never, failures: NeverFailure }
export const never = /* @__PURE__ */ createValidationStepFactory('never', { mode: 'sync' })
	.description('Reject every value')
	.interfaces<NeverContract>()
	.failures({ neverAccepted: { description: 'No value is accepted' } })
	.implement(({ step }) => () => step(({ value, fail }) => fail('neverAccepted', { value })))
	.done()
