import type { ArgumentsDependent } from '../../../index'
import type { RegisteredFactory } from '../../../internal/core'
import { defineStepFactory } from '../../../index'
import { factoryMode, getOperationIdentity, registerOperationFactory } from '../../../internal/core'

type SplitOutput<S> = [S] extends [string] ? string[] : (string | undefined)[]
interface SplitContract extends ArgumentsDependent {
	params: [separator: string | RegExp, limit?: number]
	input: string
	output: SplitOutput<this['args'][0]>
}
interface PatternSnapshot { readonly source: string, readonly flags: string }
interface NormalizedSplitContract extends ArgumentsDependent {
	params: [separator: string | PatternSnapshot, limit?: number]
	input: string
	output: SplitOutput<this['args'][0]>
}
const normalizedSplit = /* @__PURE__ */ defineStepFactory('split', { mode: 'sync' })
	.description('Split a string by a separator.')
	.contract<NormalizedSplitContract>()
	.implement(({ step }) => <const A extends NormalizedSplitContract['params']>(...args: A) => {
		const separator = typeof args[0] === 'string' ? args[0] : new RegExp(args[0].source, args[0].flags)
		return step<A>(({ value, success }) => success(value.split(separator, args[1]) as SplitOutput<(readonly unknown[] & A)[0]>))
	})
	.build()

function createSplitFactory() {
	const identity = getOperationIdentity(normalizedSplit)
	if (!identity)
		throw new TypeError('Unregistered normalized factory')
	const configure = (...args: SplitContract['params']) => {
		const [separator, limit] = args
		if (limit !== undefined && typeof limit !== 'number')
			throw new TypeError('Expected numeric split limit')
		let snapshot: string | PatternSnapshot
		if (typeof separator === 'string') {
			snapshot = separator
		}
		else {
			if (!(separator instanceof RegExp))
				throw new TypeError('Expected string or RegExp separator')
			const { source, flags } = separator
			if (typeof source !== 'string' || typeof flags !== 'string')
				throw new TypeError('Expected RegExp source and flags strings')
			snapshot = Object.freeze({ source, flags })
		}
		return args.length === 1 ? normalizedSplit(snapshot) : normalizedSplit(snapshot, limit)
	}
	// Both contracts classify the string branch identically; the snapshot represents
	// only the RegExp branch. The shared operation identity retains owned execution.
	return registerOperationFactory(Object.defineProperty(configure, factoryMode, { value: normalizedSplit[factoryMode] }) as unknown as RegisteredFactory<SplitContract, 'sync', 'success', false>, identity)
}

export const split = /* @__PURE__ */ createSplitFactory()
