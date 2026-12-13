import type { ArgumentsDependent, Dependent } from '../../../index'
import type { ValidationContract } from '../../../validation-authoring'
import { bindInternalLeafHelpers } from '../../../internal/core'
import { defineValidationStepFactory } from '../../../validation-authoring'
import { structuralPattern } from '../emoji-shared'

type Mode = 'structural' | 'rgi'
type ModeOf<A extends readonly unknown[]> = A extends readonly [] ? 'structural' : Exclude<A[0], undefined> | (undefined extends A[0] ? 'structural' : never)
interface EmojiFailure<V, M> { notEmoji: { value: V, mode: M } }
interface EmojiContract extends ValidationContract, ArgumentsDependent, Dependent {
	params: [mode?: Mode]
	input: string
	output: this['currentInput']
	failures: EmojiFailure<this['currentInput'], ModeOf<this['args']>>
}
function matcher(mode: Mode): (value: string) => boolean {
	try {
		if (mode === 'structural') {
			const pattern = structuralPattern()
			return value => pattern.test(value)
		}
		// eslint-disable-next-line prefer-regex-literals -- Unsupported v syntax must fail at configuration, never import.
		const pattern = new RegExp(String.raw`[\p{RGI_Emoji}--\p{Emoji_Component}]`, 'gv')
		return value => value !== '' && value.replace(pattern, '') === ''
	}
	catch (cause) {
		throw new TypeError(`Emoji mode ${mode} is unavailable on this runtime`, { cause })
	}
}
const emojiFactory = /* @__PURE__ */ defineValidationStepFactory('emoji', { mode: 'sync' })
	.description('Emoji sequence text')
	.contract<EmojiContract>()
	.failureDocs({ notEmoji: { description: 'Expected emoji sequence text in configured mode' } })
	.dependent()
	.implement(({ step }) => <const A extends EmojiContract['params']>(...args: A) => {
		if (args.length > 1 || (args[0] !== undefined && args[0] !== 'structural' && args[0] !== 'rgi'))
			throw new TypeError('Expected structural or rgi emoji mode')
		const mode = (args[0] ?? 'structural') as ModeOf<A> & Mode
		const matches = matcher(mode)
		return step<A>(({ value, success, fail }) => matches(value) ? success(value) : fail('notEmoji', { value, mode }))
	})
	.build()
export const emoji = /* @__PURE__ */ bindInternalLeafHelpers(emojiFactory)
