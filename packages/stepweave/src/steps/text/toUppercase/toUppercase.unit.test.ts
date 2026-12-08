import assert from 'node:assert/strict'
import { it } from 'vitest'
import { success } from '../../../index'
import { toUppercase } from './toUppercase'

it.each([
	['hello', 'HELLO'],
	['HeLLo WoRlD', 'HELLO WORLD'],
	['HELLO', 'HELLO'],
	['Hello123!@#', 'HELLO123!@#'],
	['hello 你好', 'HELLO 你好'],
	['straße', 'STRASSE'],
	['', ''],
])('converts %s to %s', (input, expected) => {
	assert.deepEqual(toUppercase()
		.run(success(input)), success(expected))
})
