import { expect, it } from 'vitest'
import { failure, success } from '../../../index'
import { defined } from './defined'

it('defined accepts matching input and declares precise failure', () => {
	const step = defined()
	expect(step.definition.failures)
		.toEqual(['notDefined'])
	expect(step.run(success(null)))
		.toEqual(success(null))
	expect(step.run(success(undefined)))
		.toEqual(failure([{ path: [], cause: { code: 'notDefined', payload: { value: undefined } } }]))
})
