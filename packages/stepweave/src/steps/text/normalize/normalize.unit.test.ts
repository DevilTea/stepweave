import { expect, it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { normalize } from './normalize'

it('uses canonical composition by default and captures the explicit form', () => {
	const v = createBuilder({ normalize })
	expect(v.input<string>()
		.normalize()
		.execute('e\u0301'))
		.toEqual(success('é'))
	expect(v.input<string>()
		.normalize('NFD')
		.execute('é'))
		.toEqual(success('e\u0301'))
	for (const [form, expected] of [['NFC', 'ﬁ'], ['NFD', 'ﬁ'], ['NFKC', 'fi'], ['NFKD', 'fi']] as const) {
		expect(v.input<string>()
			.normalize(form)
			.execute('ﬁ'))
			.toEqual(success(expected))
	}
	expect(normalize('NFD').definition.params)
		.toEqual(['NFD'])
	expect(() => normalize('INVALID' as never))
		.toThrow(TypeError)
	if (false) {
		// @ts-expect-error unsupported form
		normalize('INVALID')
	}
})
