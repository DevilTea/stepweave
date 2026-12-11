import type { ErrorOf, Output, Own } from '../../../index'
import { expect, it, vi } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { blob } from './blob'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T

it('uses platform brand rather than the input prototype or a structural lookalike', () => {
	const p = createBuilder({ blob })
		.blob()
	type _Output = Check<Eq<Output<typeof p>, Blob>>
	type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notBlob: { value: unknown } }>>>
	const value = new Blob(['x'])
	const r = p.execute(value)
	expect(r.ok && r.value)
		.toBe(value)
	const file = new File(['y'], 'y.txt')
	expect(p.execute(file))
		.toEqual(success(file))
	for (const value of [undefined, null, 'x', { size: 1, name: 'x' }, Object.create(Blob.prototype)]) {
		expect(p.execute(value))
			.toEqual(failure([{ path: [], cause: { code: 'notBlob', payload: { value } } }]))
	}
})

it('returns a normal failure if the platform API is unavailable at execution', () => {
	const p = createBuilder({ blob })
		.blob()
	const value = new Blob(['x'])
	try {
		vi.stubGlobal('Blob', undefined)
		expect(p.execute(value).ok)
			.toBe(false)
		vi.stubGlobal('Blob', () => {})
		expect(p.execute(value).ok)
			.toBe(false)
		vi.stubGlobal('Blob', class {})
		expect(p.execute(value))
			.toEqual(failure([{ path: [], cause: { code: 'notBlob', payload: { value } } }]))
	}
	finally {
		vi.unstubAllGlobals()
	}
	expect(p.execute(value))
		.toEqual(success(value))
})
