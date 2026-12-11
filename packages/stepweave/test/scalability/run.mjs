/* eslint-disable antfu/no-top-level-await -- Standalone engineering runner. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import process from 'node:process'
import { withConsumer, writeReport } from '../consumer-env.mjs'

const require = createRequire(import.meta.url)
const compiler = require.resolve('typescript/bin/tsc')
const compilerVersion = JSON.parse(readFileSync(require.resolve('typescript/package.json'), 'utf8')).version
const prelude = `
import {createBuilder,defineStepFactory,type Output} from 'stepweave'
import {string,minLength,length,literal,object,array,union,tuple,number,record,oneOf,lookup,templateLiteral,templatePart,strictObject,looseObject,variant,intersection,mapItems,mapKeys} from 'stepweave/validation'
import {trim,filter,mapValues,toSorted} from 'stepweave/steps'
type Eq<A,B>=(<T>()=>T extends A?1:2) extends (<T>()=>T extends B?1:2)?true:false
type Check<T extends true>=T
`
const cases = new Map()
const repeat = (n, make) => Array.from({ length: n }, (_, i) => make(i))

for (const size of [50, 200]) {
	const steps = repeat(size - 1, i => i % 2 ? 'minLength(1)' : 'trim()')
	const result = 'type Assert=Check<Eq<Extract<ReturnType<typeof p.execute>,{ok:true}>[\'value\'],string>>'
	cases.set(`use-${size}`, `const p=createBuilder().use(string())${steps.map(step => `.use(${step})`)
		.join('')}\n${result}`)
	cases.set(`fluent-${size}`, `const p=createBuilder({string,trim,minLength}).string().${steps.join('.')}\n${result}`)
	const literals = repeat(size, i => `literal(${i})`)
	const distinct = `
type Assert=Check<Eq<Extract<ReturnType<typeof p.execute>,{ok:true}>['value'],never>>
type Errors=Extract<ReturnType<typeof p.execute>,{ok:false}>['error'][number]['cause']['payload']['expected']
type FailureAssert=Check<Eq<Errors,${repeat(size, i => i)
	.join('|')}>>
`
	cases.set(`distinct-use-${size}`, `const p=createBuilder()${literals.map(step => `.use(${step})`)
		.join('')}\n${distinct}`)
	cases.set(`distinct-fluent-${size}`, `const p=createBuilder({literal}).${literals.join('.')}\n${distinct}`)
}
const width = 200
cases.set('object-200', `const p=object({${repeat(width, i => `k${i}:literal(${i})`)
	.join(',')}})\ntype Assert=Check<Eq<Output<typeof p>,{${repeat(width, i => `k${i}:${i}`)
	.join(';')}}>>`)
cases.set('union-200', `const p=union([${repeat(width, i => `literal(${i})`)
	.join(',')}])\ntype Assert=Check<Eq<Output<typeof p>,${repeat(width, i => i)
	.join('|')}>>`)
cases.set('validation-tuple-200', `const p=tuple([${repeat(width, i => `literal(${i})`)
	.join(',')}])\ntype Assert=Check<Eq<Output<typeof p>,[${repeat(width, i => i)
	.join(',')}]>>`)
cases.set('tuple-spread-80', `const v=createBuilder({tuple,literal})
const p=v.tuple([${repeat(80, i => `{spread:v.tuple([v.literal(${i * 2}),v.literal(${i * 2 + 1})]),take:2}`)
	.join(',')}])
type Assert=Check<Eq<Extract<ReturnType<typeof p.execute>,{ok:true}>['value'],[${repeat(160, i => i)
	.join(',')}]>>`)
cases.set('nested-50', `const p=${'array('.repeat(50)}literal('x')${')'.repeat(50)}\ntype Assert=Check<Eq<Output<typeof p>,'x'${'[]'.repeat(50)}>>`)

for (const size of [16, 128]) {
	const factories = repeat(size, i => `const f${i}=defineStepFactory('f${i}',{mode:'sync'}).description('Synthetic factory').contract<{input:number,output:number,failures:{e${i}:{value:number}}}>().failureDocs({e${i}:{description:'failure'}}).implement(({step})=>()=>step(({value,success,fail})=>value>=0?success(value):fail('e${i}',{value}))).build()`)
	const methods = `const methods={${repeat(size, i => `f${i}`)
		.join(',')}}`
	const authoring = [factories.join('\n'), methods].join('\n')
	cases.set(`factory-author-${size}`, authoring)
	cases.set(`factory-registry-${size}`, `${authoring}
const p=createBuilder(methods).input<number>().${repeat(size, i => `f${i}()`)
	.join('.')}
type Assert=Check<Eq<Extract<ReturnType<typeof p.execute>,{ok:true}>['value'],number>>
type Errors=Extract<ReturnType<typeof p.execute>,{ok:false}>['error']['code']
type FailureAssert=Check<Eq<Errors,${repeat(size, i => `'e${i}'`)
	.join('|')}>>
`)
}

const lengthCases = {
	'length-fluent-200': `const p=v.array(v.number())${'.length(dynamic)'.repeat(199)}.length(2)\ntype A=Check<Out<typeof p>['length'] extends 2?true:false>`,
	'length-use-200': `const p=createBuilder().use(array(number()))${'.use(length(dynamic))'.repeat(199)}.use(length(2))\ntype A=Check<Out<typeof p>['length'] extends 2?true:false>`,
	'length-union-64': `declare const u:${repeat(64, i => i + 1)
		.join('|')}\nconst p=v.array(v.number()).length(u)\ntype A=Check<Out<typeof p>['length'] extends typeof u?true:false>`,
	'length-spread-80': `const p=v.tuple([${repeat(80, () => '{spread:v.array(v.number()).length(2)}')
		.join(',')}])\ntype A=Check<Out<typeof p>['length'] extends 160?true:false>`,
}
for (const [name, source] of Object.entries(lengthCases)) {
	cases.set(name, `const v=createBuilder({array,number,length,tuple})\ndeclare const dynamic:number\ntype Out<P extends {execute:(...a:any[])=>any}>=Extract<ReturnType<P['execute']>,{ok:true}>['value']\n${source}`)
}
const keys = repeat(80, i => JSON.stringify(`k${i}`))
cases.set('record-finite-80', `const p=record({key:oneOf(${keys.join(',')}),value:number()})\ntype Assert=Check<Eq<Output<typeof p>,Record<${keys.join('|')},number>>>`)
const lookupRows = repeat(200, i => `['key${i}',${i}]`)
	.join(',')
cases.set('lookup-root-200', `const p=createBuilder({lookup}).lookup(${lookupRows})\ntype Assert=Check<Eq<Output<typeof p>,${repeat(200, i => i)
	.join('|')}>>`)
cases.set('lookup-context-200', `const p=createBuilder({lookup}).input<'key199'>().lookup(${lookupRows})\ntype Assert=Check<Eq<Output<typeof p>,199>>`)
cases.set('template-adjacent-200', `const p=createBuilder({templateLiteral}).templateLiteral([${repeat(200, () => 'templatePart.string')
	.join(',')}])\ntype Assert=Check<Eq<Output<typeof p>,string>>`)
cases.set('template-union-200', `const p=templateLiteral([templatePart.number,[${repeat(200, i => JSON.stringify(`k${i}`))
	.join(',')} ]])\ntype Assert=Check<Eq<Output<typeof p>,${repeat(200, i => `\`` + `\${number}` + `k${i}\``)
	.join('|')}>>`)
cases.set('strict-object-200', `const p=strictObject({${repeat(width, i => `k${i}:literal(${i})`)
	.join(',')}})\ntype Assert=Check<Eq<Output<typeof p>,{${repeat(width, i => `k${i}:${i}`)
	.join(';')}}>>`)
cases.set('loose-object-200', `const p=looseObject({${repeat(width, i => `k${i}:literal(${i})`)
	.join(',')}})\ntype Assert=Check<Eq<Output<typeof p>,{${repeat(width, i => `k${i}:${i}`)
	.join(';')}} & Record<PropertyKey,unknown>>>`)
const variantRows = repeat(width, i => `[${i},v.object({kind:v.literal(${i})})]`)
	.join(',')
cases.set('variant-root-200', `const v=createBuilder({variant,object,literal})
const p=v.variant('kind',${variantRows})
type Assert=Check<Eq<Output<typeof p>['kind'],${repeat(width, i => i)
	.join('|')}>>`)
cases.set('variant-context-200', `const v=createBuilder({variant,object,literal})
const p=v.input<{kind:199}>().variant('kind',${variantRows})
type Assert=Check<Eq<Output<typeof p>,{kind:199}>>`)
cases.set('intersection-200', `const v=createBuilder({intersection,object,literal})
const p=v.intersection([${repeat(width, i => `v.object({k${i}:v.literal(${i})})`)
	.join(',')}])
type Assert=Check<Eq<Output<typeof p>['k199'],199>>
type First=Check<Eq<Output<typeof p>['k0'],0>>`)
cases.set('callback-array-100', `const v=createBuilder({filter,mapItems,toSorted})
const p=v.input<readonly (number|string)[]>().filter(x=>typeof x==='number')${'.mapItems(x=>x+1).toSorted((a,b)=>a-b)'.repeat(50)}
type Assert=Check<Eq<Output<typeof p>,number[]>>`)
cases.set('callback-map-100', `const v=createBuilder({mapKeys,mapValues})
const p=v.input<ReadonlyMap<string,number>>()${'.mapKeys(x=>x.toUpperCase()).mapValues(x=>x+1)'.repeat(50)}
type Assert=Check<Eq<Output<typeof p>,Map<string,number>>>`)
const metrics = []
function metric(output, name, suffix = '') {
	const match = output.match(new RegExp(`^${name}:\\s+([\\d.]+)${suffix}\\s*$`, 'm'))
	assert(match, `Missing compiler metric: ${name}`)
	return Number(match[1])
}
await withConsumer((directory) => {
	for (const [name, source] of cases) {
		const fixture = join(directory, `${name}.mts`)
		writeFileSync(fixture, `${prelude + source}\n`)
		// Keep each fixture isolated to prevent compiler cache reuse across sizes.
		// skipLibCheck measures consumer inference; package-smoke checks declarations without it.
		const output = execFileSync(process.execPath, [compiler, '--ignoreConfig', '--strict', '--noEmit', '--noUncheckedSideEffectImports', '--module', 'nodenext', '--target', 'es2022', '--skipLibCheck', '--extendedDiagnostics', fixture], { cwd: directory, encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'inherit'] })
		const row = { name, types: metric(output, 'Types'), instantiations: metric(output, 'Instantiations'), memoryKiB: metric(output, 'Memory used', 'K'), checkSeconds: metric(output, 'Check time', 's') }
		metrics.push(row)
		process.stdout.write(`${name}: ${row.instantiations} instantiations, ${row.checkSeconds}s\n`)
	}
})
writeReport('scalability.json', { compiler: compilerVersion, node: process.version, cases: metrics })
process.stdout.write(`Verified ${metrics.length} public type scalability fixtures.\n`)
