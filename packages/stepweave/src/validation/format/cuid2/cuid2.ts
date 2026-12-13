import type { Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface Cuid2Failure<V> { notCuid2: { value: V } }
interface Cuid2Contract extends ValidationContract, Dependent {
	input: string
	output: this['currentInput']
	failures: Cuid2Failure<this['currentInput']>
}
const cuid2Factory = /* @__PURE__ */ defineValidationStepFactory('cuid2', { mode: 'sync' })
	.description('Cuid2 bounded identifier text')
	.contract<Cuid2Contract>()
	.failureDocs({ notCuid2: { description: 'Expected cuid2 bounded identifier text' } })
	.dependent()
	.implement(({ step }) => () => step(({ value, success, fail }) => /^[a-z][0-9a-z]{1,31}$/.test(value) ? success(value) : fail('notCuid2', { value })))
	.build()
export const cuid2 = /* @__PURE__ */ bindInternalLeafHelpers(cuid2Factory)
