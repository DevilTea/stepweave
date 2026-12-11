import type { ErrorOf, Output, Own } from '../../../index'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'
import { createBuilder, failure, success } from '../../../index'
import { instance } from './instance'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
class User { readonly name = 'user' }
class Derived extends User { readonly tag = 'derived' }
abstract class Parent { abstract readonly name: string }
class Concrete extends Parent { readonly name = 'concrete' }
class BooleanHook {
	static [Symbol.hasInstance](value: unknown): boolean { return typeof value === 'number' && value % 2 === 0 }
}
class InheritedHook extends BooleanHook {}
class TypedHook {
	static [Symbol.hasInstance](value: unknown): value is number { return typeof value === 'number' && value % 2 === 0 }
}

it('retains native instance semantics and the exact constructor failure type', () => {
	const v = createBuilder({ instance })
	const p = v.instance(User)
	const value = new Derived()
	type _Output = Check<Eq<Output<typeof p>, User>>
	type _Failure = Check<Eq<ErrorOf<typeof p>[number]['cause'], Own<{ notInstance: { value: unknown, expected: typeof User } }>>>
	const r = p.execute(value)
	expect(r.ok && r.value)
		.toBe(value)
	expect(p.definition.steps[0]?.params[0])
		.toBe(User)
	expect(p.execute({ name: 'user' }))
		.toEqual(failure([{ path: [], cause: { code: 'notInstance', payload: { value: { name: 'user' }, expected: User } } }]))
	const abstract = v.instance(Parent)
	type _Abstract = Check<Eq<Output<typeof abstract>, Parent>>
	expect(abstract.execute(new Concrete()))
		.toEqual(success(new Concrete()))
	expect(v.instance(Date)
		.execute(runInNewContext('new Date(0)')).ok)
		.toBe(false)
	expect(v.instance(Date)
		.execute(Object.create(Date.prototype)).ok)
		.toBe(true)
	expect(v.instance(String)
		.execute(new Object('hi')).ok)
		.toBe(true)
	expect(v.instance(String)
		.execute('hi').ok)
		.toBe(false)
	expect(() => instance({} as never))
		.toThrow(TypeError)
	if (false) {
		// @ts-expect-error non-constructor argument
		instance(() => 1)
	}
})

it('honours custom hasInstance hooks without pretending boolean hooks are type predicates', () => {
	const v = createBuilder({ instance })
	const b = v.instance(BooleanHook)
	const g = v.instance(TypedHook)
	const inherited = v.instance(InheritedHook)
	const _direct = instance(TypedHook)
	type _B = Check<Eq<Output<typeof b>, unknown>>
	type _G = Check<Eq<Output<typeof g>, number>>
	type _I = Check<Eq<Output<typeof inherited>, unknown>>
	type _D = Check<Eq<Output<typeof _direct>, number>>
	expect(b.execute(2))
		.toEqual(success(2))
	expect(inherited.execute(2))
		.toEqual(success(2))
	expect(g.execute(2))
		.toEqual(success(2))
	expect(g.execute(3))
		.toEqual(failure([{ path: [], cause: { code: 'notInstance', payload: { value: 3, expected: TypedHook } } }]))
	const error = new Error('hook')
	class Throwing {
		static [Symbol.hasInstance](): boolean {
			throw error
		}
	}
	expect(() => v.instance(Throwing)
		.execute(2))
		.toThrow(error)
})
