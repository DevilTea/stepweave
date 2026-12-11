import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import fc from 'fast-check'
import { it } from 'vitest'
import { canonicalBase64 } from './base64-shared'

it('agrees with canonical Buffer round-trip for exhaustive terminal groups and seeded mutations', () => {
	const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
	let checked = 0
	for (const url of [false, true]) {
		const encoding = url ? 'base64url' : 'base64'
		const table = alphabet + (url ? '-_' : '+/')
		const compare = (value: string) => {
			const expected = Buffer.from(value, encoding)
				.toString(encoding) === value
			assert.equal(canonicalBase64(value, url), expected, JSON.stringify({ value, url }))
			checked++
		}
		compare('')
		for (const a of table) {
			for (const b of table) {
				compare(a + b + (url ? '' : '=='))
				for (const c of table)compare(a + b + c + (url ? '' : '='))
			}
		}
		for (const value of ['A', 'AA', 'AAA', 'AAAA', 'AAAA=', 'AA=', 'AA===', 'AA==\n', 'AA==\r', 'AA== ', 'AAAA\u0000', 'AA-_', 'AA+/', 'Zh==', 'Zm9=', 'Zh', 'Zm9']) compare(value)
		let seed = 17
		const next = () => {
			seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
			return seed
		}
		for (let i = 0; i < 10000; i++) {
			const bytes = Buffer.alloc(next() % 96)
			for (let j = 0; j < bytes.length; j++)bytes[j] = next() >>> 24
			const value = bytes.toString(encoding)
			compare(value)
			const index = next() % Math.max(value.length, 1)
			compare(value.slice(0, index) + table[next() % 64] + value.slice(index + 1))
		}
	}
	assert.equal(canonicalBase64('Zh==', false), false)
	assert.equal(canonicalBase64('Zh', true), false)
	assert.equal(canonicalBase64('Zg==', false), true)
	assert.equal(canonicalBase64('Zg', true), true)

	assert.equal(checked, 572516)
})
it('agrees with the independent byte oracle for arbitrary strings and bytes', () => {
	for (const [url, encoding] of [[false, 'base64'], [true, 'base64url']] as const) {
		fc.assert(fc.property(fc.string(), value => canonicalBase64(value, url) === (Buffer.from(value, encoding)
			.toString(encoding) === value)), { seed: 20261211, numRuns: 1000 })
		fc.assert(fc.property(fc.uint8Array(), bytes => canonicalBase64(Buffer.from(bytes)
			.toString(encoding), url)), { seed: 20261212, numRuns: 1000 })
	}
})
