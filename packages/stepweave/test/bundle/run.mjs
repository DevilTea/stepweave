/* eslint-disable antfu/no-top-level-await -- Standalone engineering runner. */
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import process from 'node:process'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import { build } from 'vite'
import { withConsumer, writeReport } from '../consumer-env.mjs'

const require = createRequire(import.meta.url)
const viteVersion = JSON.parse(readFileSync(require.resolve('vite/package.json'), 'utf8')).version
const baseline = JSON.parse(readFileSync(new URL('../engineering-baseline.json', import.meta.url), 'utf8'))
const cases = {
	'inline-one': 'import {createBuilder} from \'stepweave\'; export const p=createBuilder().input().transform(x=>x+1)',
	'string-only': 'import {createBuilder} from \'stepweave\'; import {string} from \'stepweave/validation\'; export const p=createBuilder({string}).string()',
	'validation-three': 'import {createBuilder} from \'stepweave\'; import {string,minLength} from \'stepweave/validation\'; import {trim} from \'stepweave/steps\'; export const p=createBuilder({string,trim,minLength}).string().trim().minLength(3)',
	'fluent-three': 'import {createBuilder} from \'stepweave\'; import {string,minLength} from \'stepweave/validation\'; import {trim} from \'stepweave/steps\'; export const p=createBuilder({string,trim,minLength}).input().string().trim().minLength(3)',
	'nested-structure': 'import {createBuilder} from \'stepweave\'; import {object,string,array,literal,union} from \'stepweave/validation\'; const v=createBuilder({object,string,array,literal,union}); export const p=v.object({name:v.string(),kind:v.union([v.literal(\'a\'),v.literal(\'b\')]),tags:v.array(v.string())},\'collect-all\')',
	'all-validation': 'export * from \'stepweave/validation\'',
	'all-core': 'export * from \'stepweave\'',
	'all-public': 'export * from \'stepweave\'; export * from \'stepweave/steps\'; export * from \'stepweave/validation\'; export * from \'stepweave/standard-schema\'',
}
const metrics = []
await withConsumer(async (directory) => {
	for (const [name, source] of Object.entries(cases)) {
		const entry = join(directory, `bundle-${name}.mjs`)
		writeFileSync(entry, source)
		const result = await build({
			root: directory,
			configFile: false,
			logLevel: 'silent',
			build: { write: false, minify: 'esbuild', target: 'es2022', lib: { entry, formats: ['es'], fileName: 'bundle' } },
		})
		const chunks = (Array.isArray(result) ? result : [result]).flatMap(r => r.output)
			.filter(x => x.type === 'chunk')
		assert.equal(chunks.length, 1, `Expected one self-contained chunk for ${name}`)
		assert.deepEqual(chunks[0].imports, [], `Unexpected external imports for ${name}`)
		const code = Buffer.from(chunks[0].code)
		// An unused format factory must not initialize or retain its grammar/decoder.
		if (name === 'string-only') {
			for (const marker of ['Emoji_Presentation', 'RGI_Emoji', 'JWT format decoding platform'])
				assert(!code.includes(marker), `Unused format implementation retained: ${marker}`)
		}
		const gzip = gzipSync(code).length
		const previous = baseline.bundle.find(row => row.name === name)
		assert(previous, `Missing baseline for ${name}`)
		const row = { name, raw: code.length, gzip, brotli: brotliCompressSync(code).length, baselineGzip: previous.gzip, deltaGzip: gzip - previous.gzip }
		metrics.push(row)
		process.stdout.write(`${name}: ${gzip} B gzip (baseline ${previous.gzip} B, delta ${row.deltaGzip >= 0 ? '+' : ''}${row.deltaGzip} B)\n`)
	}
})
writeReport('bundle.json', { node: process.version, vite: viteVersion, baselineCommit: baseline.commit, cases: metrics })
