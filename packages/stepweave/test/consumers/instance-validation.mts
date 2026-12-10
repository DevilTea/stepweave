/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { blob, file, instance, minSize } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
class User { readonly id = 1 }
class CustomBoolean {
	static [Symbol.hasInstance](value: unknown): boolean { return typeof value === 'number' }
}
class CustomGuard {
	static [Symbol.hasInstance](value: unknown): value is number { return typeof value === 'number' }
}
const v = createBuilder({ instance, blob, file, minSize })
const p = v.instance(User)
const b = v.instance(CustomBoolean)
const g = v.instance(CustomGuard)
const f = v.file().minSize(1)
const bl = v.blob()
type _P = Check<Eq<Output<typeof p>, User>>
type _B = Check<Eq<Output<typeof b>, unknown>>
type _G = Check<Eq<Output<typeof g>, number>>
type _F = Check<Eq<Output<typeof f>, File>>
type _Blob = Check<Eq<Output<typeof bl>, Blob>>
type _Error = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notInstance: { value: unknown, expected: typeof User } }>>>
const user = new User()
const r = p.execute(user)
if (!r.ok || r.value !== user || p.definition.steps[0]?.params[0] !== User)
	throw new Error('instance constructor identity mismatch')
if (!g.execute(1).ok || !b.execute(1).ok || g.execute('1').ok)
	throw new Error('custom instanceof mismatch')
const sample = new File(['x'], 'x.txt')
if (!f.execute(sample).ok || !bl.execute(sample).ok || f.execute(new Blob(['x'])).ok)
	throw new Error('file/blob mismatch')
if (bl.execute(Object.create(Blob.prototype)).ok || f.execute(Object.create(File.prototype)).ok)
	throw new Error('prototype lookalike accepted')
if (JSON.stringify(g.execute(2)) !== JSON.stringify(success(2)))
	throw new Error('typed custom hook mismatch')
if (false) {
	// @ts-expect-error non-constructor
	v.instance(() => 1)
}
