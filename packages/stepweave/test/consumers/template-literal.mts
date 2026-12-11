/* eslint-disable style/newline-per-chained-call -- Negative assertions and compact inference fixtures. */
import type { ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { object, templatePart as p, templateLiteral } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ templateLiteral, object })
const root = v.templateLiteral([p.number, ['px', 'em']])
const _finite = v.templateLiteral([['a', 'b'], '-', [1, 2]])
const _contextual = v.input<'1px' | 'bad'>().templateLiteral([p.number, 'px'])
const adjacent = v.templateLiteral([p.number, p.string, p.string])
const _strings = v.templateLiteral([p.string, p.string])
const _mixed = v.templateLiteral([p.number, [p.number, '12']])
const _marker = v.templateLiteral(['\u0000', p.number, '\u0000'])
const _empty = v.templateLiteral([])
const nested = v.object({ text: root })
type _Root = Check<Eq<Output<typeof root>, `${number}px` | `${number}em`>>
type _Finite = Check<Eq<Output<typeof _finite>, 'a-1' | 'a-2' | 'b-1' | 'b-2'>>
type _Context = Check<Eq<Output<typeof _contextual>, '1px'>>
type _Adjacent = Check<Eq<Output<typeof adjacent>, `${number}${string}${string}`>>
type _Strings = Check<Eq<Output<typeof _strings>, string>>
type _Mixed = Check<Eq<Output<typeof _mixed>, `${number}${number}` | `${number}12`>>
type _Marker = Check<Eq<Output<typeof _marker>, `\u0000${number}\u0000`>>
type _Empty = Check<Eq<Output<typeof _empty>, ''>>
type _Nested = Check<Eq<Output<typeof nested>, { text: `${number}px` | `${number}em` }>>
type _Failure = Check<Eq<ErrorOf<typeof _contextual>[number]['cause'], Own<{ notTemplateLiteral: { value: '1px' | 'bad', template: string } }>>>
function dynamic(suffix: string) {
	return v.templateLiteral([p.number, suffix])
}
function _dynamicUnion(part: 'px' | typeof p.string) {
	return v.templateLiteral([p.number, part])
}
function _dynamicNumber(value: number) {
	return v.templateLiteral([p.string, value])
}
function _dynamicBoolean(value: boolean) {
	return v.templateLiteral([p.number, value])
}
function _dynamicPattern(value: `${number}`) {
	return v.templateLiteral([p.number, value])
}
function _dynamicArray(parts: string[]) {
	return v.templateLiteral(parts)
}
type _Dynamic = Check<Eq<Output<ReturnType<typeof dynamic>>, string>>
type _DynamicUnion = Check<Eq<Output<ReturnType<typeof _dynamicUnion>>, string>>
type _DynamicNumber = Check<Eq<Output<ReturnType<typeof _dynamicNumber>>, string>>
type _DynamicBoolean = Check<Eq<Output<ReturnType<typeof _dynamicBoolean>>, string>>
type _DynamicPattern = Check<Eq<Output<ReturnType<typeof _dynamicPattern>>, string>>
type _DynamicArray = Check<Eq<Output<ReturnType<typeof _dynamicArray>>, string>>
const direct = templateLiteral([p.number, 'px']).run(success('1px' as const))
type _Direct = Check<Eq<Extract<typeof direct, { ok: true }>['value'], '1px'>>
if (!direct.ok || !dynamic('px').execute('-42px').ok || adjacent.execute('1').ok || !adjacent.execute('1x').ok)
	throw new Error('template literal mismatch')
const miss = nested.execute({ text: 'bad' })
if (miss.ok || miss.error[0].path[0] !== 'text' || miss.error[0].cause.code !== 'notTemplateLiteral')
	throw new Error('template literal projection mismatch')
if (false) {
	// @ts-expect-error symbol is not interpolatable
	v.templateLiteral([Symbol('unsupported')])
	// @ts-expect-error empty alternatives
	v.templateLiteral([[]])
	// @ts-expect-error Pipeline is not a grammar
	v.templateLiteral([root])
	// @ts-expect-error nested alternatives unsupported
	v.templateLiteral([[['x']]])
}
