// Run from the repository root after building the selected research variant.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

const dir = mkdtempSync(join(tmpdir(), 'length-context-'))
const target = join(dir, 'node_modules', 'stepweave')
const prelude = `
import {createBuilder,createPipeline} from 'stepweave'
import {array,number,length,tuple} from 'stepweave/validation'
const v=createBuilder({array,number,length,tuple})
declare const dynamic:number
type Out<P extends {execute:(...a:any[])=>any}>=Extract<ReturnType<P['execute']>,{ok:true}>['value']
type Check<T extends true>=T
`
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const cases = {
	'length-fluent-200': `const p=v.array(v.number())${'.length(dynamic)'.repeat(199)}.length(2)
type A=Check<Out<typeof p>['length'] extends 2?true:false>`,
	'length-direct-200': `const p=createPipeline({mode:'sync',steps:[array(number()),${'length(dynamic),'.repeat(199)}length(2)]})
type A=Check<Out<typeof p>['length'] extends 2?true:false>`,
	'length-union-64': `declare const u:${repeat(64, i => i + 1)
		.join('|')}
const p=v.array(v.number()).length(u)
type A=Check<Out<typeof p>['length'] extends typeof u?true:false>`,
	'length-spread-80': `const p=v.tuple([${repeat(80, () => '{spread:v.array(v.number()).length(2)}')
		.join(',')}])
type A=Check<Out<typeof p>['length'] extends 160?true:false>`,
}
const metrics = []
try {
	mkdirSync(target, { recursive: true })
	cpSync('packages/stepweave/dist', join(target, 'dist'), { recursive: true })
	cpSync('packages/stepweave/package.json', join(target, 'package.json'))
	for (const [name, source] of Object.entries(cases)) {
		const fixture = join(dir, `${name}.mts`)
		writeFileSync(fixture, prelude + source)
		const output = execFileSync(process.execPath, [resolve('node_modules/typescript/bin/tsc'), '--ignoreConfig', '--strict', '--noUncheckedIndexedAccess', '--exactOptionalPropertyTypes', '--noEmit', '--module', 'nodenext', '--target', 'es2022', '--skipLibCheck', '--extendedDiagnostics', fixture], { cwd: dir, encoding: 'utf8' })
		const metric = key => Number(output.match(new RegExp(`^${key}:\\s+([\\d.]+)`, 'm'))?.[1])
		metrics.push({ name, types: metric('Types'), instantiations: metric('Instantiations'), memoryKiB: metric('Memory used'), checkSeconds: metric('Check time') })
	}
	process.stdout.write(`${JSON.stringify(metrics, null, 2)}\n`)
}
finally {
	rmSync(dir, { recursive: true, force: true })
}
