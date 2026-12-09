import { expect, it } from 'vitest'
import { failure, success } from '../../../index'
import { nonNull } from './nonNull'

it('nonNull accepts matching input and declares precise failure', () => {
	const step = nonNull()
	expect(step.definition.failures)
		.toEqual(['notNonNull'])
	expect(step.run(success(undefined)))
		.toEqual(success(undefined))
	expect(step.run(success(null)))
		.toEqual(failure([{ path: [], cause: { code: 'notNonNull', payload: { value: null } } }]))
})
