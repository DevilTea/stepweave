import { expect, it } from 'vitest'
import { failure, success } from '../../../index'
import { nonNullish } from './nonNullish'

it('nonNullish accepts matching input and declares precise failure', () => {
	const step = nonNullish()
	expect(step.definition.failures)
		.toEqual(['notNonNullish'])
	expect(step.run(success(0)))
		.toEqual(success(0))
	expect(step.run(success(null)))
		.toEqual(failure([{ path: [], cause: { code: 'notNonNullish', payload: { value: null } } }]))
})
