/* eslint-disable style/newline-per-chained-call -- Keep negative type contracts on the asserted line. */
import type { ErrorOf, Output, Own } from 'stepweave'
import { createBuilder, success } from 'stepweave'
import { toBoolean, toDate } from 'stepweave/steps'
import { bigint, date, number, object, parseBigint, parseBoolean, parseNumber, string, toBigint, toNumber, toSafeNumber, toString } from 'stepweave/validation'

type Eq<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false
type Check<T extends true> = T
const v = createBuilder({ number, bigint, string, date, object, toString, toNumber, toBigint, toBoolean, toDate, parseNumber, parseBigint, parseBoolean, toSafeNumber })
const radix = v.number().toString(16)
const _native = v.toString()
const _parser = v.input<'42'>().parseNumber()
const _safe = v.input<1n>().toSafeNumber()
const _date = v.input<number>().toDate()
const _bool = v.toBoolean()
type _Radix = Check<Eq<Output<typeof radix>, string>>
type _Native = Check<Eq<Output<typeof _native>, string>>
type _Parser = Check<Eq<Output<typeof _parser>, number>>
type _ParseError = Check<Eq<ErrorOf<typeof _parser>[number]['cause'], Own<{ invalidNumberText: { value: '42' } }>>>
type _Safe = Check<Eq<Output<typeof _safe>, number>>
type _Date = Check<Eq<Output<typeof _date>, Date>>
type _Boolean = Check<Eq<Output<typeof _bool>, boolean>>
type _BooleanError = Check<Eq<ErrorOf<typeof _bool>, never>>
const dynamic: [] | [number] = Date.now() > 0 ? [16] : []
const numeric = v.number().toString(...dynamic)
if (JSON.stringify(numeric.execute(255)) !== JSON.stringify(success('ff')))
	throw new Error('dynamic radix mismatch')
if (JSON.stringify(radix.execute(255)) !== JSON.stringify(success('ff')))
	throw new Error('radix mismatch')
if (JSON.stringify(v.toString().execute(null)) !== JSON.stringify(success('null')))
	throw new Error('native string mismatch')
const nested = v.object({ amount: v.string().parseNumber() }).execute({ amount: ' ' })
if (nested.ok || nested.error[0].path[0] !== 'amount' || nested.error[0].cause.code !== 'invalidNumberText')
	throw new Error('parser failure projection mismatch')
if (v.string().toDate().date().execute('invalid').ok)
	throw new Error('Invalid Date passed date()')
if (false) {
	// @ts-expect-error radix requires numeric input
	v.toString(16)
	// @ts-expect-error radix requires numeric input
	v.string().toString(16)
	// @ts-expect-error possibly configured radix requires numeric input
	v.toString(...dynamic)
	// @ts-expect-error direct factory with possibly configured radix requires numeric input
	toString(...dynamic).run(success('wrong'))
	// @ts-expect-error parse needs string
	v.number().parseNumber()
	// @ts-expect-error safe converter needs bigint
	v.number().toSafeNumber()
	// @ts-expect-error date needs string or number
	v.toDate()
}
