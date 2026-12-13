import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'

interface SymbolFailure { notSymbol: { value: unknown } }
interface SymbolContract extends ValidationContract { input: unknown, output: symbol, failures: SymbolFailure }
const symbolFactory = /* @__PURE__ */ defineValidationStepFactory('symbol', { mode: 'sync' })
	.description('Symbol')
	.contract<SymbolContract>()
	.failureDocs({ notSymbol: { description: 'Expected symbol' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'symbol' ? success(value) : fail('notSymbol', { value })))
	.build()
// A closed kernel that returns one fresh Result, so its helpers are bound
// once at setup like number and string.
export const symbol = /* @__PURE__ */ bindInternalLeafHelpers(symbolFactory)
