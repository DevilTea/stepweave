import type { ErrorOf, Output } from 'stepweave'
import { createBuilder } from 'stepweave'
import { emoji, jwtFormat, mimeType } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ emoji, jwtFormat, mimeType })
const a = v.input<'😀'>()
	.emoji()
const b = v.input<'😀'>()
	.emoji('rgi')
const mode: [mode?: 'structural' | 'rgi'] = []
const _d = v.input<'😀'>()
	.emoji(...mode)
type _A = Check<Eq<ErrorOf<typeof a>[number]['cause']['payload'], { value: '😀', mode: 'structural' }>>
type _B = Check<Eq<ErrorOf<typeof b>[number]['cause']['payload'], { value: '😀', mode: 'rgi' }>>
type _D = Check<Eq<ErrorOf<typeof _d>[number]['cause']['payload']['mode'], 'structural' | 'rgi'>>
const jwt = v.input<'eyJhbGciOiJub25lIn0.e30.'>()
	.jwtFormat()
type _JWT = Check<Eq<Output<typeof jwt>, 'eyJhbGciOiJub25lIn0.e30.'>>
type _JWTE = Check<Eq<ErrorOf<typeof jwt>[number]['cause']['payload'], { value: 'eyJhbGciOiJub25lIn0.e30.' }>>
interface FileLike { readonly type: 'image/png', name: string, id: 7 }
const m = v.input<FileLike>()
	.mimeType('image/*', 'application/pdf')
type _M = Check<Eq<Output<typeof m>, FileLike>>
type _ME = Check<Eq<ErrorOf<typeof m>[number]['cause']['payload'], { value: FileLike, actual: string, expected: readonly string[] }>>
const value = { type: 'image/png', name: 'a', id: 7 } as const
const result = m.execute(value)
if (!a.execute('😀').ok || !b.execute('😀').ok || !jwt.execute('eyJhbGciOiJub25lIn0.e30.').ok || !result.ok || result.value !== value)
	throw new Error('remaining format runtime')
if (false) {
	// @ts-expect-error nonempty patterns
	mimeType()
	// @ts-expect-error invalid mode
	emoji('registered')
	v.input<number>()
	// @ts-expect-error requires type-bearing input
		.mimeType('image/png')
}
