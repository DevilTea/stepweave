import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface BigintFailure { notBigint: { value: unknown } }
interface BigintContract extends ValidationContract { input: unknown, output: bigint, failures: BigintFailure }
const bigintFactory = /* @__PURE__ */ defineValidationStepFactory('bigint', { mode: 'sync' })
	.description('Bigint')
	.contract<BigintContract>()
	.failureDocs({ notBigint: { description: 'Expected bigint' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'bigint' ? success(value) : fail('notBigint', { value })))
	.build()
export const bigint = /* @__PURE__ */ bindInternalLeafHelpers(bigintFactory)
