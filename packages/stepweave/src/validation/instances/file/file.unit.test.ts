import type { ErrorOf, Output, Own } from '../../../index'
import { expect, it, vi } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { file } from './file'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('uses platform brand rather than the input prototype or a structural lookalike', () => {
	const p = createBuilder({ file })
		.file()
	type _Output = Check<Eq<Output<typeof p>, File>>
	type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notFile: { value: unknown } }>>>
	const value = new File(['y'], 'y.txt')
	const r = p.execute(value)
	expect(r.ok && r.value)
		.toBe(value)
	const blob = new Blob(['x'])
	expect(p.execute(blob))
		.toEqual(failure([{ path: [], cause: { code: 'notFile', payload: { value: blob } } }]))
	for (const value of [undefined, null, 'x', { size: 1, name: 'x' }, Object.create(File.prototype)]) {
		expect(p.execute(value))
			.toEqual(failure([{ path: [], cause: { code: 'notFile', payload: { value } } }]))
	}
})

it('returns a normal failure if the platform API is unavailable at execution', () => {
	const p = createBuilder({ file })
		.file()
	const value = new File(['y'], 'y.txt')
	try {
		vi.stubGlobal('File', undefined)
		expect(p.execute(value).ok)
			.toBe(false)
		vi.stubGlobal('File', () => {})
		expect(p.execute(value).ok)
			.toBe(false)
		vi.stubGlobal('File', class {})
		expect(p.execute(value))
			.toEqual(failure([{ path: [], cause: { code: 'notFile', payload: { value } } }]))
	}
	finally {
		vi.unstubAllGlobals()
	}
	expect(p.execute(value))
		.toEqual(success(value))
})
