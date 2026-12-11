import { expect, it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { toLowercase } from './toLowercase'

it('lowercases native Unicode text without coercion or locale options', () => {
	const p = createBuilder({ toLowercase })
		.input<string>()
		.toLowercase()
	for (const [input, expected] of [['HELLO', 'hello'], ['HeLLo 你好', 'hello 你好'], ['İ', 'i\u0307'], ['ΟΣ', 'ος'], ['', '']] as const) {
		expect(p.execute(input))
			.toEqual(success(expected))
	}
	expect(p.definition.steps[0]?.failures)
		.toEqual([])
})
