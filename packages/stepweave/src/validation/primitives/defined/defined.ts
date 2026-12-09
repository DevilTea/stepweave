import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow } from '../shared'
import { createValidationStepFactory } from '../../../validation-authoring'

type NonUndefined = NonNullable<unknown> | null
interface DefinedFailure { notDefined: { value: undefined } }
interface DefinedContract extends ValidationContract, Dependent { input: unknown, output: Narrow<this['currentInput'], NonUndefined>, failures: DefinedFailure }
export const defined = /* @__PURE__ */ createValidationStepFactory('defined', { mode: 'sync' })
	.description('Defined')
	.interfaces<DefinedContract>()
	.failures({ notDefined: { description: 'Expected defined' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => value === undefined ? fail('notDefined', { value: undefined }) : success(value as Parameters<typeof success>[0])))
	.done()
