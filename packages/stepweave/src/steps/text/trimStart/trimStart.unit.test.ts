import { expect, it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { trimStart } from './trimStart'

it('removes only leading whitespace and preserves non-whitespace', () => {
	const p = createBuilder({ trimStart })
		.input<string>()
		.trimStart()
	expect(p.execute('  hi  '))
		.toEqual(success('hi  '))
	for (const pad of ['\t', '\n', '\u00A0', '\u2028', '\u3000', '\uFEFF']) {
		expect(p.execute(`${pad}x${pad}`))
			.toEqual(success(`x${pad}`))
	}
	for (const pad of ['\u180E', '\u200B', '\u2060']) {
		expect(p.execute(`${pad}x`))
			.toEqual(success(`${pad}x`))
	}
	expect(p.execute(' \t\n '))
		.toEqual(success(''))
	expect(p.execute(''))
		.toEqual(success(''))
})
