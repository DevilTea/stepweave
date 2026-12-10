import { expect, it } from 'vitest'
import { createBuilder, success } from '../../../index'
import { trimEnd } from './trimEnd'

it('removes only trailing whitespace and preserves non-whitespace', () => {
	const p = createBuilder({ trimEnd })
		.input<string>()
		.trimEnd()
	expect(p.execute('  hi  '))
		.toEqual(success('  hi'))
	for (const pad of ['\t', '\n', '\u00A0', '\u2028', '\u3000', '\uFEFF']) {
		expect(p.execute(`${pad}x${pad}`))
			.toEqual(success(`${pad}x`))
	}
	for (const pad of ['\u180E', '\u200B', '\u2060']) {
		expect(p.execute(`x${pad}`))
			.toEqual(success(`x${pad}`))
	}
	expect(p.execute(' \t\n '))
		.toEqual(success(''))
	expect(p.execute(''))
		.toEqual(success(''))
})
