import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow } from '../shared'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface NullishFailure { notNonNullish: { value: null | undefined } }
interface NonNullishContract extends ValidationContract, Dependent { input: unknown, output: Narrow<this['currentInput'], NonNullable<unknown>>, failures: NullishFailure }
export const nonNullish = /* @__PURE__ */ defineValidationStepFactory('nonNullish', { mode: 'sync' })
	.description('Non-nullish')
	.contract<NonNullishContract>()
	.failureDocs({ notNonNullish: { description: 'Expected non-nullish' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => value === null || value === undefined ? fail('notNonNullish', { value: value as null | undefined }) : success(value as Parameters<typeof success>[0])))
	.build()
