import { expect, it } from 'vitest'
import { failure, success } from '../../../index'
import { oneOf } from './oneOf'

it('oneOf accepts matching input and declares precise failure', () => {
	const step = oneOf('a', 2)
	expect(step.definition.failures)
		.toEqual(['notOneOf'])
	expect(step.run(success('a')))
		.toEqual(success('a'))
	expect(step.run(success('b')))
		.toEqual(failure([{ path: [], cause: { code: 'notOneOf', payload: { value: 'b', expectedValues: ['a', 2] } } }]))
})
