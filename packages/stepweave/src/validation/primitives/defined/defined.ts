import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import type { Narrow } from '../shared'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

type NonUndefined = NonNullable<unknown> | null
interface DefinedFailure { notDefined: { value: undefined } }
interface DefinedContract extends ValidationContract, Dependent { input: unknown, output: Narrow<this['currentInput'], NonUndefined>, failures: DefinedFailure }
const definedFactory = /* @__PURE__ */ defineValidationStepFactory('defined', { mode: 'sync' })
	.description('Defined')
	.contract<DefinedContract>()
	.failureDocs({ notDefined: { description: 'Expected defined' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => value === undefined ? fail('notDefined', { value: undefined }) : success(value as Parameters<typeof success>[0])))
	.build()
export const defined = /* @__PURE__ */ bindInternalLeafHelpers(definedFactory)
