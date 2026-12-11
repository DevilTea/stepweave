import assert from 'node:assert/strict'
import { isIP } from 'node:net'
import process from 'node:process'
import { success } from 'stepweave'
import { isoDate as dateFactory, isoDateTime as dateTimeFactory, email as emailFactory, ip as ipFactory, isoTime as timeFactory, url as urlFactory } from 'stepweave/validation'

const dateStep = dateFactory()
const timeStep = timeFactory()
const dateTimeStep = dateTimeFactory()
const emailStep = emailFactory()
const ip4 = ipFactory(4)
const ip6 = ipFactory(6)
function isoDate(value) {
	return dateStep.run(success(value)).ok
}
function isoTime(value) {
	return timeStep.run(success(value)).ok
}
function isoDateTime(value) {
	return dateTimeStep.run(success(value)).ok
}
function email(value) {
	return emailStep.run(success(value)).ok
}
function ip(value) {
	return ip4.run(success(value)).ok ? 4 : ip6.run(success(value)).ok ? 6 : 0
}
const NativeURL = URL
const cache = new Map()
function url(value, allowed, useParse) {
	const key = `${allowed.join(',')}:${useParse}`
	let step = cache.get(key)
	if (!step) {
		const descriptor = Object.getOwnPropertyDescriptor(NativeURL, 'parse')
		try {
			if (!useParse)
				Object.defineProperty(NativeURL, 'parse', { value: undefined, configurable: true })
			step = urlFactory(...allowed)
			cache.set(key, step)
		}
		finally {
			Object.defineProperty(NativeURL, 'parse', descriptor)
		}
	}
	const actual = step.run(success(value)).ok
	let expected
	try {
		expected = allowed.includes(new NativeURL(value).protocol.slice(0, -1))
	}
	catch {
		expected = false
	}
	assert.equal(actual, expected, value)
	return actual
}
let calendarCount = 0
const date = new Date(0)
function pad(v, width = 2) {
	return String(v)
		.padStart(width, '0')
}
for (let y = 0; y < 10000; y++) {
	for (let m = 0; m <= 13; m++) {
		for (let d = 0; d <= 32; d++) {
			date.setUTCFullYear(y, m - 1, d)
			const expected = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d
			const text = `${pad(y, 4)}-${pad(m)}-${pad(d)}`
			assert.equal(isoDate(text), expected, text)
			calendarCount++
		}
	}
}
let clockCount = 0
for (let h = 0; h <= 25; h++) {
	for (let m = 0; m <= 60; m++) {
		for (let s = 0; s <= 60; s++) {
			const text = `${pad(h)}:${pad(m)}:${pad(s)}`
			const expected = (h < 24 && m < 60 && s < 60) || (h === 24 && m === 0 && s === 0)
			assert.equal(isoTime(text), expected, text)
			assert.equal(isoTime(`${text}.0`), expected)
			assert.equal(isoTime(`${text},1`), expected && h < 24)
			clockCount += 3
		}
	}
}
for (const [text, expected] of [
	['0000-02-29T24:00:00,00+23:59', true],
	['1900-02-29T00:00:00Z', false],
	['2000-02-29T00:00:00', true],
	['2024-01-01T12:34:56.123456789Z', true],
	['2024-01-01T12:34:56+24:00', false],
	['2024-01-01T24:00:00.1', false],
	['2024-01-01T12:34:60Z', false],
	['2024-01-01t12:34:56z', false],
	['2024-01-01 12:34:56', false],
	['2024-01-01T12:34:56+00:60', false],
]) assert.equal(isoDateTime(text), expected, text)

let seed = 17
function next() {
	seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
	return seed
}
let ipCount = 0
function compare(value) {
	// Node accepts zone identifiers; the candidate deliberately rejects them.
	const expected = value.includes('%') ? 0 : isIP(value)
	assert.equal(ip(value), expected, value)
	ipCount++
}
for (const value of ['::', '::1', '1::', '1:2:3:4:5:6:7:8', '::ffff:192.0.2.1', '1:2:3:4:5:6:192.0.2.1', '1:2:3:4:5:6::192.0.2.1', '1:2:3:4:5:6:7:8::', '1:::2', ':::', '192.168.01.1', '255.255.255.255', '256.1.1.1', 'fe80::1%eth0', '[::1]', '::1/128', '0x7f.0.0.1', '1.2.3.4:80', '1.2.3.4::', '::192.0.2.1', ''])compare(value)
for (let i = 0; i < 30000; i++) {
	const v4 = Array.from({ length: 4 }, () => String(next() >>> 24))
		.join('.')
	const groups = Array.from({ length: 8 }, () => ((next() >>> 16) & 0xFFFF).toString(16))
	const left = next() % 8
	const right = left + 1 + (next() % (8 - left))
	const compressed = `${groups.slice(0, left)
		.join(':')}::${groups.slice(right)
		.join(':')}`
	const full = groups.join(':')
	const embedded = `${groups.slice(0, 6)
		.join(':')}:${v4}`
	for (const value of [v4, full, compressed, embedded, `${compressed}:`, `0${v4}`, `${full}:1`, `::${v4}`, `${full.slice(0, -1)}g`])compare(value)
}
let emailCount = 0
const maxDomain = ['a'.repeat(63), 'a'.repeat(63), 'a'.repeat(61)].join('.')
for (const [value, expected] of [['a@localhost', true], ['Alice+tag@example.com', true], ['o\'neill@xn--bcher-kva.example', true], ['a..b@example.com', false], ['.a@example.com', false], ['a.@example.com', false], ['a@foo.123', false], ['a@example.com.', false], ['a@[127.0.0.1]', false], ['ü@example.com', false], ['"a b"@example.com', false], ['a@a_b', false], [`${'a'.repeat(64)}@${maxDomain}`, true], [`${'a'.repeat(65)}@x`, false], [`${'a'.repeat(64)}@${maxDomain}a`, false]]) {
	assert.equal(email(value), expected, value)
	emailCount++
}
let urlCount = 0
const urlCases = ['https://example.com', '  https://example.com  ', 'https://exa\nmple.com', 'https:example.com', 'http://127.1', 'https://bücher.example', 'https://user:secret@example.com', 'https://example.com/%ZZ', 'ftp://example.com', 'mailto:a@example.com', 'custom:hello', 'https://', '//example.com', '/relative', 'https://[::1]', 'https://example.com:65536', 'https:\\\\example.com', 'https://example.com/\u0000', 'file:///tmp/a']
for (const protocols of [['http', 'https'], ['https'], ['ftp', 'mailto', 'custom', 'file']]) {
	for (const value of urlCases) {
		assert.equal(url(value, protocols, true), url(value, protocols, false), value)
		urlCount++
	}
}
assert.equal(url('https:example.com', ['https'], true), true)
assert.equal(url('/relative', ['https'], true), false)
for (let i = 0; i < 10000; i++) {
	const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789:/?#@[]%\\ \n\t'
	const value = `https:${Array.from({ length: next() % 50 }, () => alphabet[next() % alphabet.length])
		.join('')}`
	assert.equal(url(value, ['https'], true), url(value, ['https'], false), value)
	urlCount++
}
process.stdout.write(`${JSON.stringify({ calendarCount, clockCount, ipCount, emailCount, urlCount })}\n`)
