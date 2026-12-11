import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { success } from 'stepweave'
import { emoji, jwtFormat } from 'stepweave/validation'

const structural = emoji()
const rgi = emoji('rgi')
// eslint-disable-next-line prefer-regex-literals -- Compare runtime-created property-of-strings matcher.
const nativeRGI = new RegExp(String.raw`[\p{RGI_Emoji}--\p{Emoji_Component}]`, 'gv')
function compare(value) {
	const expected = value !== '' && value.replace(nativeRGI, '') === ''
	assert.equal(rgi.run(success(value)).ok, expected, value)
	if (expected)
		assert(structural.run(success(value)).ok, value)
}
let singles = 0
const emojiChars = []
for (let cp = 0; cp <= 0x10FFFF; cp++) {
	const value = String.fromCodePoint(cp)
	compare(value)
	if (/\p{Emoji}/u.test(value))
		emojiChars.push(value)
	singles++
}
let flags = 0
for (let a = 0x1F1E6; a <= 0x1F1FF; a++) {
	for (let b = 0x1F1E6; b <= 0x1F1FF; b++) {
		const value = String.fromCodePoint(a, b)
		assert(structural.run(success(value)).ok)
		compare(value)
		flags++
	}
}
let modifiers = 0
for (const character of emojiChars) {
	for (let mod = 0x1F3FB; mod <= 0x1F3FF; mod++) {
		compare(character + String.fromCodePoint(mod))
		modifiers++
	}
}
const step = jwtFormat()
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const header = Buffer.from('{"alg":"HS256"}')
	.toString('base64url')
let seed = 913
function next() {
	seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
	return seed
}
let jwt = 0
for (let i = 0; i < 10000; i++) {
	// Alternate arbitrary byte sequences with valid Unicode JSON object payloads.
	const bytes = i % 2 ? Buffer.from(JSON.stringify({ x: String.fromCodePoint(next() % 0x110000) })) : Buffer.concat([Buffer.from('{"x":"'), Buffer.from(Array.from({ length: next() % 64 }, () => next() >>> 24)), Buffer.from('"}')])
	const value = [header, bytes.toString('base64url'), 'Zg'].join('.')
	let expected = false
	try {
		const decoded = JSON.parse(decoder.decode(bytes))
		expected = decoded !== null && typeof decoded === 'object' && !Array.isArray(decoded)
	}
	catch {}
	assert.equal(step.run(success(value)).ok, expected, value)
	jwt++
}
process.stdout.write(`${JSON.stringify({ unicode: process.versions.unicode, singles, flags, modifiers, jwt })}\n`)
