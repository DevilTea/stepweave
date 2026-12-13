import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

type NonNull = NonNullable<unknown> | undefined
interface NullFailure { notNonNull: { value: null } }
interface NonNullContract extends ValidationContract, Dependent { input: unknown, output: Narrow<this['currentInput'], NonNull>, failures: NullFailure }
const nonNullFactory = /* @__PURE__ */ defineValidationStepFactory('nonNull', { mode: 'sync' })
	.description('Non-null')
	.contract<NonNullContract>()
	.failureDocs({ notNonNull: { description: 'Expected non-null' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => value === null ? fail('notNonNull', { value: null }) : success(value as Parameters<typeof success>[0])))
	.build()
export const nonNull = /* @__PURE__ */ bindInternalLeafHelpers(nonNullFactory)
