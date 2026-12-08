import type { ValidationContract } from '../../../validation-authoring'
import { createValidationStepFactory } from '../../../validation-authoring'

interface SymbolFailure { notSymbol: { value: unknown } }
interface SymbolContract extends ValidationContract { input: unknown, output: symbol, failures: SymbolFailure }
export const symbol = /* @__PURE__ */ createValidationStepFactory('symbol', { mode: 'sync' })
	.description('Symbol')
	.interfaces<SymbolContract>()
	.failures({ notSymbol: { description: 'Expected symbol' } })
	.implement(({ step }) => () => step(({ value, success, fail }) => typeof value === 'symbol' ? success(value) : fail('notSymbol', { value })))
	.done()
