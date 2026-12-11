/* eslint-disable antfu/no-top-level-await -- Standalone contract runner awaits bundler verification before cleanup. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const runtimeOnly = process.argv[2] === '--runtime-only'
const suppliedArtifact = process.argv[3]
if (runtimeOnly)
	assert(suppliedArtifact, 'Expected packed artifact path')
const tsc = runtimeOnly ? undefined : require.resolve('typescript/bin/tsc')
const work = mkdtempSync(join(tmpdir(), 'stepweave-consumer-'))
function run(command, args, cwd = work) {
	execFileSync(command, args, { cwd, stdio: 'inherit', timeout: 120_000 })
}
async function bundle(file, source) {
	const { build } = await import('vite')
	const entry = join(work, file)
	writeFileSync(entry, source)
	const result = await build({
		root: work,
		configFile: false,
		logLevel: 'silent',
		build: { write: false, minify: false, lib: { entry, formats: ['es'], fileName: 'bundle' } },
	})
	const output = (Array.isArray(result) ? result : [result]).flatMap(item => item.output)
	const chunks = output.filter(item => item.type === 'chunk')
	assert.equal(chunks.length, 1)
	return chunks[0].code
}
function compile(...files) {
	if (runtimeOnly)
		return
	run(process.execPath, [tsc, '--ignoreConfig', '--strict', '--noUncheckedSideEffectImports', '--noEmit', '--target', 'es2022', '--module', 'nodenext', ...files])
}
try {
	if (runtimeOnly)
		copyFileSync(suppliedArtifact, join(work, 'stepweave.tgz'))
	else run('pnpm', ['pack', '--pack-destination', work], directory)
	const [file, ...other] = readdirSync(work)
		.filter(name => name.endsWith('.tgz'))
	assert(file)
	assert.equal(other.length, 0)
	const artifact = join(work, file)
	if (!runtimeOnly)
		run('pnpm', ['exec', 'publint', 'run', artifact], directory)
	assert.match(execFileSync('tar', ['-xOf', artifact, 'package/LICENSE'], { encoding: 'utf8' }), /MIT License/)
	const manifest = JSON.parse(execFileSync('tar', ['-xOf', artifact, 'package/package.json'], { encoding: 'utf8' }))
	assert.equal(manifest.name, 'stepweave')
	assert.deepEqual(manifest.exports, JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')).exports)
	assert.equal(Object.keys(manifest.dependencies ?? {}).length, 0)
	assert.equal(manifest.peerDependenciesMeta['@standard-schema/spec'].optional, true)
	copyFileSync(join(directory, '../../pnpm-workspace.yaml'), join(work, 'pnpm-workspace.yaml'))
	copyFileSync(join(directory, '../../.npmrc'), join(work, '.npmrc'))
	const consumer = { name: 'stepweave-smoke', private: true, type: 'module', packageManager: 'pnpm@10.34.4', dependencies: { stepweave: `file:./${file}` } }
	const install = () => {
		writeFileSync(join(work, 'package.json'), JSON.stringify(consumer))
		run('pnpm', ['install', '--prefer-offline', '--ignore-scripts', '--strict-peer-dependencies', '--no-frozen-lockfile'])
	}
	install()
	assert.equal(existsSync(join(work, 'node_modules/@standard-schema/spec')), false)
	// Run and compile every first-party documentation example against the exact installed tarball.
	const examples = readdirSync(join(directory, 'src'), { recursive: true })
		.filter(file => file.endsWith('.examples.ts'))
	const snippets = []
	for (const [index, file] of examples.entries()) {
		const source = readFileSync(join(directory, 'src', file), 'utf8')
		const name = `doc-example-${index}.mts`
		writeFileSync(join(work, name), source)
		run(process.execPath, [name])
		const match = source.match(/\/\/ #region usage\n([\s\S]*?)\/\/ #endregion usage/)
		assert(match, file)
		const snippet = `doc-snippet-${index}.mts`
		writeFileSync(join(work, snippet), match[1])
		snippets.push(snippet)
	}
	compile(...snippets)
	// Contextual inference uses stricter consumer options to discriminate sparse array types.
	for (const name of ['collection-evidence', 'custom-evidence', 'native-collections', 'fluent-only', 'argument-contract', 'text-transform', 'date-validation', 'instance-validation', 'json-validation', 'primitive-conversion', 'value-lookup', 'template-literal', 'object-policy', 'variant', 'intersection', 'collection-projection', 'callback-collection', 'pattern-format', 'parsed-format', 'remaining-format', 'core-mappings', 'recursive']) {
		const file = `${name}.mts`
		copyFileSync(join(directory, 'test/consumers', file), join(work, file))
		if (!runtimeOnly)
			run(process.execPath, [tsc, '--ignoreConfig', '--strict', '--noUncheckedIndexedAccess', '--exactOptionalPropertyTypes', '--noEmit', '--target', 'es2022', '--module', 'nodenext', file])
		run(process.execPath, [file])
	}

	// Platform-specific declarations must not impose DOM or Node ambient dependencies.
	if (!runtimeOnly) {
		copyFileSync(join(directory, 'test/consumers/no-platform-types.mts'), join(work, 'no-platform-types.mts'))
		const compilerOptions = { strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true, noEmit: true, target: 'es2022', module: 'nodenext' }
		const typeRoots = [join(require.resolve('@types/node/package.json'), '../..')]
		for (const [name, lib, types, files] of [
			['bare', ['es2022'], [], ['no-platform-types.mts']],
			['dom', ['es2022', 'dom'], [], ['instance-validation.mts']],
			['node', ['es2022'], ['node'], ['instance-validation.mts']],
		]) {
			const config = `platform-${name}.json`
			writeFileSync(join(work, config), JSON.stringify({ compilerOptions: { ...compilerOptions, lib, types, typeRoots }, files }))
			run(process.execPath, [tsc, '-p', config])
		}
	}

	process.stdout.write(`Verified ${examples.length} documentation examples against exact tarball.\n`)

	writeFileSync(join(work, 'core.mts'), `
import {createBuilder, success, type Result, type Step, type Input, type Output, type ErrorOf} from 'stepweave'
import {trim} from 'stepweave/steps'
import {defined, nonNull, nonNullish, oneOf, string, literal, object, array, union, minLength, maxLength, length, minSize, maxSize, size, empty, notEmpty, includes, has, hasValue, startsWith, endsWith, matches, number, bigint, boolean, symbol, never, unknown, atLeast, atMost, greaterThan, lessThan, finite, integer, safeInteger, isNaN, multipleOf, type Issues} from 'stepweave/validation'
const p=createBuilder({string,trim,minLength}).string().trim().minLength(2)
const q=createBuilder().input<readonly [1,2]>().use(minLength(2))
const s:Result<readonly [1,2],unknown>=q.execute([1,2])
const o=object({name: string(), items:array(literal(2)), kind:union([literal('a'),literal('b')])})
const v:Result<{name:string;items:2[];kind:'a'|'b'},unknown>=o.run(success({}))
const fluent=createBuilder({string,trim,minLength,literal,object,array,union})
const f=fluent.literal('ok').minLength(2)
const g=fluent.input().object({name:string(),items:array(literal(2)),kind:union([literal('a'),literal('b')])})
type Eq<A,B>=(<T>()=>T extends A?1:2) extends (<T>()=>T extends B?1:2)?true:false
type Check<T extends true>=T
const directChild=fluent.string().trim().minLength(3)
const pipelineDirectArray=array(directChild)
const pipelineExplicitArray=array(directChild.asStep())
type _PipelineDirectArray=Check<Eq<typeof pipelineDirectArray,typeof pipelineExplicitArray>>
const fluentArray=fluent.array(directChild)
const explicitFluentArray=fluent.input().array(directChild.asStep())
type _DirectFluentArray=Check<Eq<ReturnType<typeof fluentArray.execute>,ReturnType<typeof explicitFluentArray.execute>>>
const noFailureArray=array(fluent.input())
type _NoFailureArray=Check<Eq<typeof noFailureArray,ReturnType<typeof array<unknown,never>>>>
const directObject=object({name:directChild,kind:literal('a')})
const explicitObject=object({name:directChild.asStep(),kind:literal('a')})
type _DirectObject=Check<Eq<ReturnType<typeof directObject.run>,ReturnType<typeof explicitObject.run>>>
const directUnion=union([number(),directChild])
const explicitUnion=union([number(),directChild.asStep()])
type _DirectUnion=Check<Eq<ReturnType<typeof directUnion.run>,ReturnType<typeof explicitUnion.run>>>
// @ts-expect-error typed input is not unknown
array(fluent.input<string>().trim())
// @ts-expect-error async Pipeline not accepted
array(createBuilder().async().input())
// @ts-expect-error non-validation failures not accepted
array(fluent.input().transformToResult(()=>({ok:false,error:'bad'} as const)))
const scoped=createBuilder({string}).register({trim}).register({minLength})
const ready=scoped.string().trim().minLength(2)
type _RootInput=Check<Eq<Parameters<typeof ready.execute>[0],unknown>>
type _ExplicitInput=Check<Eq<typeof ready,ReturnType<typeof explicitPipeline>>>
function explicitPipeline(){return scoped.input().string().trim().minLength(2)}
const asyncReady=scoped.async().string().trim()
type _AsyncRoot=Check<Eq<typeof asyncReady.mode,'async'>>
// @ts-expect-error root does not accept narrower first Step
scoped.trim()
// @ts-expect-error duplicate
scoped.register({string})
// @ts-expect-error root is not a Pipeline
array(scoped)
// @ts-expect-error registration locked in async root
scoped.async().register({literal})
// @ts-expect-error reserved name
createBuilder({async:string})
type _F=Check<Eq<Extract<ReturnType<typeof f.execute>,{ok:true}>['value'],'ok'>>
type _MinLength=Check<Eq<ReturnType<typeof f.execute>,Result<'ok',Issues<{readonly code:'notLiteral',readonly payload:{value:unknown,expected:'ok'}}> | Issues<{readonly code:'notMinLength',readonly payload:{value:'ok',minimum:2,length:number}}>>>>
const equality=createBuilder({defined,nonNull,nonNullish,oneOf,literal,array,object,union})
const narrowed=equality.input<'a'|'b'|null>().nonNullish().literal('a' as string)
type _Narrow=Check<Eq<Extract<ReturnType<typeof narrowed.execute>,{ok:true}>['value'],'a'|'b'>>
const candidate=oneOf('a',2)
type _CandidateInput=Check<Eq<Input<typeof candidate>,unknown>>
type _CandidateOutput=Check<Eq<Output<typeof candidate>,'a'|2>>
type _CandidateError=Check<Eq<ErrorOf<typeof candidate>,Issues<{readonly code:'notOneOf',readonly payload:{value:unknown,expectedValues:readonly ('a'|2)[]}}>>>
const mixedShape=object({entry:array(candidate), name:directChild, data:nonNullish()})
type _MixedShape=Check<Eq<Output<typeof mixedShape>,{entry:('a'|2)[],name:string,data:NonNullable<unknown>}>>
const mixedUnion=equality.input().union([literal('a'),equality.input().oneOf(2,3)])
type _MixedUnion=Check<Eq<Extract<ReturnType<typeof mixedUnion.execute>,{ok:true}>['value'],'a'|2|3>>
// @ts-expect-error nonempty candidates required
oneOf()
// @ts-expect-error primitive candidates only
literal({})
// @ts-expect-error unknown-input children cannot require length
array(minLength(2))
const measurements=createBuilder({minLength,maxLength,length,minSize,maxSize,size,empty,notEmpty})
const sized=measurements.input<Set<number>>().minSize(1).maxSize(3).size(2).notEmpty('size')
const directEmpty=empty('length').run(success('' as const))
type _Empty=Check<Eq<typeof directEmpty,Result<'',Issues<{readonly code:'notEmpty',readonly payload:{value:'',property:'length',observed:number}}>>>>
const emptyFluent=measurements.input<''>().empty('length')
type _EmptyFluent=Check<Eq<ReturnType<typeof emptyFluent.execute>,typeof directEmpty>>
const lengthChain=measurements.input<string>().minLength(1).maxLength(3).length(2).notEmpty('length')
const key='length' as 'length'|'size'
// @ts-expect-error dynamically selected key requires both properties
empty(key).run(success(''))
// @ts-expect-error dynamically selected key requires both properties
measurements.input<string>().empty(key)
// @ts-expect-error incompatible key
measurements.input<Set<number>>().notEmpty('length')
// @ts-expect-error incompatible measurement
measurements.input<number>().minLength(1)
const membership=createBuilder({includes,has,hasValue,startsWith,endsWith,matches})
const inc=membership.input<readonly number[]>().includes(2,-1)
const directInc=includes(2,-1).run(success([1,2] as readonly number[]))
type _Inc=Check<Eq<ReturnType<typeof inc.execute>,typeof directInc>>
const omitted=membership.input<string>().includes('x')
type _IncOmitted=Check<Eq<ReturnType<typeof omitted.execute>,Result<string,Issues<{readonly code:'notIncludes',readonly payload:{value:string,expected:'x',position:undefined}}>>>>
const match=membership.input<'abc'>().matches(/abc/g)
const directMatch=matches(/abc/g).run(success('abc' as const))
type _Match=Check<Eq<ReturnType<typeof match.execute>,typeof directMatch>>
type _MatchPayload=Check<Eq<typeof directMatch,Result<'abc',Issues<{readonly code:'notMatches',readonly payload:{value:'abc',source:string,flags:string}}>>>>
const mapMembership=membership.input<ReadonlyMap<string,number>>().has('id').hasValue(2)
const textMatch=membership.input<string>().startsWith('a').endsWith('z').matches(/a.*z/)
// @ts-expect-error wrong receiver
membership.input<string>().includes(2)
// @ts-expect-error unknown search not accepted in full
membership.input<number[]>().includes(2 as unknown)
// @ts-expect-error wrong key
has(2).run(success(new Map([['id',2]])))
// @ts-expect-error wrong regex argument
matches('a')
// @ts-expect-error wrong regex receiver
membership.input<number>().matches(/a/)
// @ts-expect-error no values capability
membership.input<string>().hasValue(2)
type _G=Check<Eq<Extract<ReturnType<typeof g.execute>,{ok:true}>['value'],{name:string;items:2[];kind:'a'|'b'}>>
type Cause<K extends string>={readonly code:K,readonly payload:{value:unknown}}
const primitives=createBuilder({number,bigint,boolean,symbol,never,unknown,array})
const n=primitives.input().number()
const b=primitives.input().bigint()
const bool=primitives.input().boolean()
const sym=primitives.input().symbol()
const impossible=primitives.input().never()
const unrestricted=primitives.input().unknown()
const items=primitives.input().array(unknown())
const failingItems=primitives.input().array(number())
const identityItems=array(createBuilder().input<unknown>().asStep())
type _N=Check<Eq<ReturnType<typeof n.execute>,Result<number,Issues<Cause<'notNumber'>>>>>
type _B=Check<Eq<ReturnType<typeof b.execute>,Result<bigint,Issues<Cause<'notBigint'>>>>>
type _Bool=Check<Eq<ReturnType<typeof bool.execute>,Result<boolean,Issues<Cause<'notBoolean'>>>>>
type _Sym=Check<Eq<ReturnType<typeof sym.execute>,Result<symbol,Issues<Cause<'notSymbol'>>>>>
type _Impossible=Check<Eq<ReturnType<typeof impossible.execute>,Result<never,Issues<Cause<'neverAccepted'>>>>>
type _Unrestricted=Check<Eq<ReturnType<typeof unrestricted.execute>,Result<unknown,never>>>
type _Items=Check<Eq<ReturnType<typeof items.execute>,Result<unknown[],Issues<Cause<'notArray'>>>>>
type _FailingItems=Check<Eq<ReturnType<typeof failingItems.execute>,Result<number[],Issues<Cause<'notArray'>|Cause<'notNumber'>>>>>
type _IdentityItems=Check<Eq<ReturnType<typeof identityItems.run<never>>,Result<unknown[],Issues<Cause<'notArray'>>>>>
const directArray=array(unknown())
type _DirectArray=Check<Eq<ReturnType<typeof directArray.run<never>>,Result<unknown[],Issues<Cause<'notArray'>>>>>

const numeric = createBuilder({atLeast,atMost,greaterThan,lessThan,finite,integer,safeInteger,isNaN,multipleOf})
const atLeastDirect=atLeast(3).run(success(2 as const))
const atLeastBig=atLeast(3n).run(success(4n as const))
const atLeastFluent=numeric.input<2>().atLeast(3)
const atLeastBigFluent=numeric.input<4n>().atLeast(3n)
type AtLeastCause<V,N>={readonly code:'notAtLeast',readonly payload:{value:V,minimum:N}}
type _AtLeastDirect=Check<Eq<typeof atLeastDirect,Result<2,Issues<AtLeastCause<2,3>>>>>
type _AtLeastBig=Check<Eq<typeof atLeastBig,Result<4n,Issues<AtLeastCause<4n,3n>>>>>
type _AtLeastFluent=Check<Eq<ReturnType<typeof atLeastFluent.execute>,typeof atLeastDirect>>
type _AtLeastBigFluent=Check<Eq<ReturnType<typeof atLeastBigFluent.execute>,typeof atLeastBig>>
// @ts-expect-error mismatched numeric kind
atLeast(3n).run(success(2))
// @ts-expect-error mismatched fluent kind
numeric.input<number>().atLeast(3n)
// @ts-expect-error mixed kind input
numeric.input<number|bigint>().atLeast(3)
// @ts-expect-error ambiguous bound
atLeast(3 as number|bigint)
// @ts-expect-error ambiguous spread
atLeast(...([3] as [number]|[bigint]))
// @ts-expect-error mismatched tuple
createBuilder({bigint,atLeast}).bigint().atLeast(3)
const atMostDirect=atMost(3).run(success(2 as const))
const atMostBig=atMost(3n).run(success(4n as const))
const atMostFluent=numeric.input<2>().atMost(3)
const atMostBigFluent=numeric.input<4n>().atMost(3n)
type AtMostCause<V,N>={readonly code:'notAtMost',readonly payload:{value:V,maximum:N}}
type _AtMostDirect=Check<Eq<typeof atMostDirect,Result<2,Issues<AtMostCause<2,3>>>>>
type _AtMostBig=Check<Eq<typeof atMostBig,Result<4n,Issues<AtMostCause<4n,3n>>>>>
type _AtMostFluent=Check<Eq<ReturnType<typeof atMostFluent.execute>,typeof atMostDirect>>
type _AtMostBigFluent=Check<Eq<ReturnType<typeof atMostBigFluent.execute>,typeof atMostBig>>
// @ts-expect-error mismatched numeric kind
atMost(3n).run(success(2))
// @ts-expect-error mismatched fluent kind
numeric.input<number>().atMost(3n)
// @ts-expect-error mixed kind input
numeric.input<number|bigint>().atMost(3)
// @ts-expect-error ambiguous bound
atMost(3 as number|bigint)
// @ts-expect-error ambiguous spread
atMost(...([3] as [number]|[bigint]))
// @ts-expect-error mismatched tuple
createBuilder({bigint,atMost}).bigint().atMost(3)
const greaterThanDirect=greaterThan(3).run(success(2 as const))
const greaterThanBig=greaterThan(3n).run(success(4n as const))
const greaterThanFluent=numeric.input<2>().greaterThan(3)
const greaterThanBigFluent=numeric.input<4n>().greaterThan(3n)
type GreaterThanCause<V,N>={readonly code:'notGreaterThan',readonly payload:{value:V,minimum:N}}
type _GreaterThanDirect=Check<Eq<typeof greaterThanDirect,Result<2,Issues<GreaterThanCause<2,3>>>>>
type _GreaterThanBig=Check<Eq<typeof greaterThanBig,Result<4n,Issues<GreaterThanCause<4n,3n>>>>>
type _GreaterThanFluent=Check<Eq<ReturnType<typeof greaterThanFluent.execute>,typeof greaterThanDirect>>
type _GreaterThanBigFluent=Check<Eq<ReturnType<typeof greaterThanBigFluent.execute>,typeof greaterThanBig>>
// @ts-expect-error mismatched numeric kind
greaterThan(3n).run(success(2))
// @ts-expect-error mismatched fluent kind
numeric.input<number>().greaterThan(3n)
// @ts-expect-error mixed kind input
numeric.input<number|bigint>().greaterThan(3)
// @ts-expect-error ambiguous bound
greaterThan(3 as number|bigint)
// @ts-expect-error ambiguous spread
greaterThan(...([3] as [number]|[bigint]))
// @ts-expect-error mismatched tuple
createBuilder({bigint,greaterThan}).bigint().greaterThan(3)
const lessThanDirect=lessThan(3).run(success(2 as const))
const lessThanBig=lessThan(3n).run(success(4n as const))
const lessThanFluent=numeric.input<2>().lessThan(3)
const lessThanBigFluent=numeric.input<4n>().lessThan(3n)
type LessThanCause<V,N>={readonly code:'notLessThan',readonly payload:{value:V,maximum:N}}
type _LessThanDirect=Check<Eq<typeof lessThanDirect,Result<2,Issues<LessThanCause<2,3>>>>>
type _LessThanBig=Check<Eq<typeof lessThanBig,Result<4n,Issues<LessThanCause<4n,3n>>>>>
type _LessThanFluent=Check<Eq<ReturnType<typeof lessThanFluent.execute>,typeof lessThanDirect>>
type _LessThanBigFluent=Check<Eq<ReturnType<typeof lessThanBigFluent.execute>,typeof lessThanBig>>
// @ts-expect-error mismatched numeric kind
lessThan(3n).run(success(2))
// @ts-expect-error mismatched fluent kind
numeric.input<number>().lessThan(3n)
// @ts-expect-error mixed kind input
numeric.input<number|bigint>().lessThan(3)
// @ts-expect-error ambiguous bound
lessThan(3 as number|bigint)
// @ts-expect-error ambiguous spread
lessThan(...([3] as [number]|[bigint]))
// @ts-expect-error mismatched tuple
createBuilder({bigint,lessThan}).bigint().lessThan(3)
const finiteDirect=finite().run(success(2 as const))
const finiteFluent=numeric.input<2>().finite()
type _FiniteDirect=Check<Eq<typeof finiteDirect,Result<2,Issues<{readonly code:'notFinite',readonly payload:{value:2}}>>>>
type _FiniteFluent=Check<Eq<ReturnType<typeof finiteFluent.execute>,typeof finiteDirect>>
// @ts-expect-error only supports numbers
finite().run(success(1n))
// @ts-expect-error unknown input
numeric.input().finite()
const integerDirect=integer().run(success(2 as const))
const integerFluent=numeric.input<2>().integer()
type _IntegerDirect=Check<Eq<typeof integerDirect,Result<2,Issues<{readonly code:'notInteger',readonly payload:{value:2}}>>>>
type _IntegerFluent=Check<Eq<ReturnType<typeof integerFluent.execute>,typeof integerDirect>>
// @ts-expect-error only supports numbers
integer().run(success(1n))
// @ts-expect-error unknown input
numeric.input().integer()
const safeIntegerDirect=safeInteger().run(success(2 as const))
const safeIntegerFluent=numeric.input<2>().safeInteger()
type _SafeIntegerDirect=Check<Eq<typeof safeIntegerDirect,Result<2,Issues<{readonly code:'notSafeInteger',readonly payload:{value:2}}>>>>
type _SafeIntegerFluent=Check<Eq<ReturnType<typeof safeIntegerFluent.execute>,typeof safeIntegerDirect>>
// @ts-expect-error only supports numbers
safeInteger().run(success(1n))
// @ts-expect-error unknown input
numeric.input().safeInteger()
const isNaNDirect=isNaN().run(success(2 as const))
const isNaNFluent=numeric.input<2>().isNaN()
type _IsNaNDirect=Check<Eq<typeof isNaNDirect,Result<2,Issues<{readonly code:'notNaN',readonly payload:{value:2}}>>>>
type _IsNaNFluent=Check<Eq<ReturnType<typeof isNaNFluent.execute>,typeof isNaNDirect>>
// @ts-expect-error only supports numbers
isNaN().run(success(1n))
// @ts-expect-error unknown input
numeric.input().isNaN()


const multipleDirect=multipleOf(3).run(success(6 as const))
const multipleBig=multipleOf(3n).run(success(4n as const))
const multipleFluent=numeric.input<6>().multipleOf(3)
const multipleBigFluent=numeric.input<4n>().multipleOf(3n)
type MultipleCause<V,N>={readonly code:'notMultipleOf',readonly payload:{value:V,divisor:N}}
type _MultipleDirect=Check<Eq<typeof multipleDirect,Result<6,Issues<MultipleCause<6,3>>>>>
type _MultipleBig=Check<Eq<typeof multipleBig,Result<4n,Issues<MultipleCause<4n,3n>>>>>
type _MultipleFluent=Check<Eq<ReturnType<typeof multipleFluent.execute>,typeof multipleDirect>>
type _MultipleBigFluent=Check<Eq<ReturnType<typeof multipleBigFluent.execute>,typeof multipleBig>>
const brand=6 as number&{readonly brand:unique symbol}
const brandedMultiple=multipleOf(3 as 3|5).run(success(brand))
type _MultipleBrand=Check<Eq<typeof brandedMultiple,Result<typeof brand,Issues<MultipleCause<typeof brand,3|5>>>>>
const multiplePipeline=createBuilder({number,multipleOf}).number().multipleOf(0.1)
// @ts-expect-error mismatched numeric kind
multipleOf(3n).run(success(2))
// @ts-expect-error mismatched fluent kind
numeric.input<number>().multipleOf(3n)
// @ts-expect-error mixed kind input
numeric.input<number|bigint>().multipleOf(3)
// @ts-expect-error unknown input
numeric.input().multipleOf(3)
// @ts-expect-error ambiguous bound
multipleOf(3 as number|bigint)
// @ts-expect-error ambiguous spread
multipleOf(...([3] as [number]|[bigint]))
// @ts-expect-error mismatched tuple
createBuilder({bigint,multipleOf}).bigint().multipleOf(3)
// @ts-expect-error mismatched fluent use
numeric.input<number>().use(multipleOf(3n))
void multiplePipeline

// @ts-expect-error manual step construction lacks private contract
const fake:Step<unknown,string,never>={mode:'sync',channel:'success',definition:string().definition,run:()=>success('fake')}
// @ts-expect-error wrong fluent input
fluent.input().literal(1).minLength(2)
// @ts-expect-error obsolete helper is not exported
import {fromFactory} from 'stepweave'
void [f,g,fake,fromFactory]
// @ts-expect-error invalid downstream contract
createBuilder({literal,trim}).literal(1).trim()
// @ts-expect-error async helper is unavailable
createBuilder().input<string>().transformAsync(async x=>x)
// @ts-expect-error no public internal imports
import 'stepweave/internal/core'
void [p,s,v]
`)
	compile('core.mts')
	writeFileSync(join(work, 'smoke.mjs'), `
import assert from 'node:assert/strict'
import { createBuilder, success } from 'stepweave'
import { trim } from 'stepweave/steps'
import { defined, nonNull, nonNullish, oneOf, string, minLength, object, literal, union, array, tuple, number, multipleOf, empty, notEmpty, size, includes, has, hasValue, startsWith, endsWith, matches } from 'stepweave/validation'
import { toStandardSchema } from 'stepweave/standard-schema'
const p=createBuilder({string,trim,minLength}).string().trim().minLength(2)
assert.deepEqual(p.execute(' ok '),success('ok'))
assert.deepEqual(object({kind:union([literal('a'),literal('b')])}).run(success({kind:'b'})),success({kind:'b'}))
assert.deepEqual(toStandardSchema(p, i=>i.cause.code)['~standard'].validate('x'),{issues:[{message:'notMinLength',path:[]}]})
const fluent=createBuilder({string,trim,minLength,literal,object,array,union})
assert.deepEqual(fluent.string().trim().minLength(2).execute(' ok '),success('ok'))
const scoped=createBuilder({string}).register({trim}).register({minLength})
assert.deepEqual(scoped.string().trim().minLength(2).execute(' ok '),success('ok'))
assert.deepEqual(await scoped.async().string().trim().execute(' x '),success('x'))
assert.throws(()=>scoped.register({string}),/duplicate registration/)
assert.throws(()=>createBuilder({async:string}),/reserved name/)
const directChild=fluent.string().trim().minLength(3)
assert.deepEqual(fluent.array(directChild).execute([' abc ']),success(['abc']))
assert.deepEqual(array(directChild).run(success([' x '])),array(directChild.asStep()).run(success([' x '])))
assert.deepEqual(object({name:directChild}).run(success({name:' abc '})),success({name:'abc'}))
assert.deepEqual(union([literal('auto'),directChild]).run(success(' abc ')),success('abc'))
assert.throws(()=>array({...directChild}),/unowned configured Step/)
assert.deepEqual(array(oneOf('a',2)).run(success(['a',2])),success(['a',2]))
assert.deepEqual(object({data:nonNullish(),name:directChild}).run(success({data:0,name:' abc '})),success({data:0,name:'abc'}))
assert.throws(()=>array({...literal(1)}),/unowned configured Step/)
assert.throws(()=>literal(),TypeError)
assert.throws(()=>oneOf(),TypeError)
assert.equal(oneOf(NaN,-0).run(success(0)).ok,false)
assert.deepEqual(defined().run(success(null)),success(null))
assert.deepEqual(nonNull().run(success(undefined)),success(undefined))
assert.deepEqual(fluent.input().object({kind:union([literal('a'),literal('b')]),tags:array(string())}).execute({kind:'a',tags:['x']}),success({kind:'a',tags:['x']}))
assert.deepEqual(minLength(3).run(success('ab')),{ok:false,error:[{path:[],cause:{code:'notMinLength',payload:{value:'ab',minimum:3,length:2}}}]})
const dual={length:1,size:0}
assert.deepEqual(empty('size').run(success(dual)),success(dual))
assert.deepEqual(empty('length').run(success(dual)),{ok:false,error:[{path:[],cause:{code:'notEmpty',payload:{value:dual,property:'length',observed:1}}}]})
assert.deepEqual(notEmpty('length').run(success(dual)),success(dual))
assert.deepEqual(size(1).run(success(new Set([1]))),success(new Set([1])))
const regex=/a/g
regex.lastIndex=10
const regexStep=matches(regex)
Object.defineProperty(regex,'source',{value:'b'})
assert.deepEqual(regexStep.definition.params,['a','g'])
assert.equal(JSON.stringify(regexStep.definition.params),'["a","g"]')
assert.deepEqual(regexStep.run(success('a')),success('a'))
assert.deepEqual(regexStep.run(success('a')),success('a'))
assert.deepEqual(regexStep.run(success('b')),{ok:false,error:[{path:[],cause:{code:'notMatches',payload:{value:'b',source:'a',flags:'g'}}}]})
assert.equal(regex.lastIndex,10)
assert.deepEqual(createBuilder({matches}).input().use(string()).matches(/a/).execute('a'),success('a'))
assert.equal(includes('x',-1).run(success('xy')).ok,true)
assert.equal(includes('x',-1).run(success(['x','y'])).ok,false)
assert.equal(has('key').run(success(new Map([['key',undefined]]))).ok,true)
assert.equal(hasValue(NaN).run(success(new Map([['key',NaN]]))).ok,true)
assert.equal(startsWith('a',1).run(success('ba')).ok,true)
assert.equal(endsWith('a',1).run(success('ab')).ok,true)
const numericPipeline=createBuilder({number,multipleOf}).number().multipleOf(0.1)
assert.deepEqual(numericPipeline.execute(0.3),success(0.3))
assert.deepEqual(numericPipeline.execute(0.1+0.2),{ok:false,error:[{path:[],cause:{code:'notMultipleOf',payload:{value:0.30000000000000004,divisor:0.1}}}]})
assert.equal(multipleOf(3).run(success(1e16)).ok,false)
assert.equal(multipleOf(100).run(success(1000000000000000100)).ok,true)
assert.equal(multipleOf(128).run(success(1000000000000000100)).ok,false)
assert.equal(multipleOf(Number.MIN_VALUE).run(success(1)).ok,true)
assert.equal(multipleOf(1).run(success(Number.MIN_VALUE)).ok,false)
assert.ok(Object.is(multipleOf(0.1).run(success(-0)).value,-0))
assert.deepEqual(multipleOf(3n).run(success(3n*10n**100n)),success(3n*10n**100n))
assert.throws(()=>multipleOf(-0),TypeError)
assert.throws(()=>multipleOf(0n),TypeError)
assert.throws(()=>multipleOf(Infinity),TypeError)
assert.deepEqual(createBuilder({multipleOf}).input().use(number()).multipleOf(0.1).execute(0.3),success(0.3))
const owned=string()
assert.throws(()=>createBuilder().use({...owned}),/unowned configured Step/)
assert.throws(()=>array({...owned}),/unowned configured Step/)
const {string:foreignString,literal:foreignLiteral}=await import('./foreign-dist/validation.mjs')
assert.throws(()=>createBuilder().use(foreignString()),/unowned configured Step/)
assert.throws(()=>array(foreignString()),/unowned configured Step/)
assert.throws(()=>array(foreignLiteral(1)),/unowned configured Step/)
const {createBuilder:foreignBuilder}=await import('./foreign-dist/index.mjs')
const tupleBuilder=createBuilder({tuple,number,literal,array})
const tupleHead=tupleBuilder.tuple([tupleBuilder.literal(1),tupleBuilder.literal(2)])
const tuplePipeline=tupleBuilder.tuple([{spread:tupleHead,take:2},{spread:tupleBuilder.array(tupleBuilder.number()),take:'rest'},tupleBuilder.literal(3)])
assert.deepEqual(tuplePipeline.execute([1,2,4,5,3]),success([1,2,4,5,3]))
assert.deepEqual(toStandardSchema(tuplePipeline,i=>i.cause.code)['~standard'].validate([1,2,'bad',3]),{issues:[{message:'notNumber',path:[2]}]})
const foreignChild=foreignBuilder({foreignString}).foreignString()
assert.throws(()=>array(foreignChild),/unowned configured Step/)
assert.throws(()=>tuple([foreignChild]),/unowned configured Step/)
assert.deepEqual(createBuilder().transformToResult(x=>foreignString().run(success(x))).execute('x'),success('x'))
assert.equal('getOperationIdentity' in await import('stepweave'),false)
assert.equal('fromFactory' in await import('stepweave'),false)
for(const name of ['createPipeline','createStepFactory','transform','transformAsync','transformToResult','transformToResultAsync','recover','recoverAsync','recoverToResult','recoverToResultAsync','handleResult','handleResultAsync']) assert.equal(name in await import('stepweave'),false)
await assert.rejects(import('stepweave/internal/core'),{code:'ERR_PACKAGE_PATH_NOT_EXPORTED'})
`)
	cpSync(join(work, 'node_modules/stepweave/dist'), join(work, 'foreign-dist'), { recursive: true })
	run(process.execPath, ['smoke.mjs'])
	if (!runtimeOnly) {
		const inlineBundle = await bundle('inline-bundle.mjs', 'import {createBuilder} from \'stepweave\'; export const p=createBuilder().input().transform(x=>x+1)')
		assert.match(inlineBundle, /transform/)
		assert.doesNotMatch(inlineBundle, /notArray|notText|notNumber|notBigint|notBoolean|notSymbol|neverAccepted|notAtLeast|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notMultipleOf|notIncludes|notHas|notStartsWith|notEndsWith|notMatches|Pattern matching|Accept any value/)
		const validationBundle = await bundle('validation-bundle.mjs', 'import {createBuilder} from \'stepweave\'; import {string} from \'stepweave/validation\'; export const p=createBuilder({string}).string()')
		assert.match(validationBundle, /notText/)
		assert.doesNotMatch(validationBundle, /notArray|notLiteral|notNumber|notBigint|notBoolean|notSymbol|neverAccepted|notAtLeast|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notMultipleOf|notIncludes|notHas|notStartsWith|notEndsWith|notMatches|Pattern matching|Accept any value/)
		const objectBundle = await bundle('object-bundle.mjs', 'import {object,string} from \'stepweave/validation\'; export const step=object({name:string()})')
		assert.match(objectBundle, /missingKey/)
		assert.doesNotMatch(objectBundle, /unexpectedKeys|preserve undeclared own values|reject undeclared own keys/)
		const strictBundle = await bundle('strict-object-bundle.mjs', 'import {strictObject,string} from \'stepweave/validation\'; export const step=strictObject({name:string()})')
		assert.match(strictBundle, /unexpectedKeys/)
		assert.doesNotMatch(strictBundle, /preserve undeclared own values/)
		const looseBundle = await bundle('loose-object-bundle.mjs', 'import {looseObject,string} from \'stepweave/validation\'; export const step=looseObject({name:string()})')
		assert.match(looseBundle, /preserve undeclared own values/)
		assert.doesNotMatch(looseBundle, /unexpectedKeys|reject undeclared own keys/)
		const variantBundle = await bundle('variant-bundle.mjs', 'import {variant,literal} from \'stepweave/validation\'; export const step=variant(\'kind\',[\'a\',literal(\'a\')])')
		assert.match(variantBundle, /invalidDiscriminator/)
		assert.doesNotMatch(variantBundle, /unmappedValue/)
		const variantLookupBundle = await bundle('variant-lookup-bundle.mjs', 'import {lookup} from \'stepweave/validation\'; export const step=lookup([1,2])')
		assert.match(variantLookupBundle, /unmappedValue/)
		assert.doesNotMatch(variantLookupBundle, /invalidDiscriminator/)
		const intersectionBundle = await bundle('intersection-bundle.mjs', 'import {intersection,literal} from \'stepweave/validation\'; export const step=intersection([literal(1),literal(1)])')
		assert.match(intersectionBundle, /conflictingOutputs/)
		assert.doesNotMatch(intersectionBundle, /invalidDiscriminator|unmappedValue/)
		assert.doesNotMatch(objectBundle, /conflictingOutputs/)
		assert.doesNotMatch(variantBundle, /conflictingOutputs/)
		const base64Bundle = await bundle('base64-bundle.mjs', 'import {base64} from \'stepweave/validation\'; export const step=base64()')
		assert.match(base64Bundle, /notBase64/)
		assert.doesNotMatch(base64Bundle, /notBase64Url|notHex|notUuid|notMac|notHostname|notCuid2|notUlid|notNanoid/)
		const hostnameBundle = await bundle('hostname-bundle.mjs', 'import {hostname} from \'stepweave/validation\'; export const step=hostname()')
		assert.match(hostnameBundle, /notHostname/)
		assert.doesNotMatch(hostnameBundle, /notBase64|notHex|notUuid|notMac|notCuid2|notUlid|notNanoid/)
		assert.doesNotMatch(validationBundle, /notBase64|notHex|notUuid|notMac|notHostname|notCuid2|notUlid|notNanoid/)
		const projectionBundle = await bundle('projection-bundle.mjs', 'import {toKeys} from \'stepweave/steps\'; export const step=toKeys()')
		assert.match(projectionBundle, /Collect native collection keys/)
		assert.doesNotMatch(projectionBundle, /Collect native collection (entries|values)|Collect a finite synchronous iterable|Slice a string or array/)
		const registryBundle = await bundle('registry-bundle.mjs', 'import {createBuilder} from \'stepweave\'; import {string} from \'stepweave/validation\'; export const p=createBuilder({string}).input().string()')
		assert.match(registryBundle, /notText/)
		assert.doesNotMatch(registryBundle, /notArray|notLiteral|notNumber|notBigint|notBoolean|notSymbol|neverAccepted|notAtLeast|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notMultipleOf|notIncludes|notHas|notStartsWith|notEndsWith|notMatches|Pattern matching|Accept any value/)
		const numberBundle = await bundle('number-bundle.mjs', 'import {number} from \'stepweave/validation\'; export const step=number()')
		assert.match(numberBundle, /notNumber/)
		assert.doesNotMatch(numberBundle, /notText|notArray|notLiteral|notBigint|notBoolean|notSymbol|neverAccepted|notAtLeast|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notMultipleOf|notIncludes|notHas|notStartsWith|notEndsWith|notMatches|Pattern matching|Accept any value/)
		const rangeBundle = await bundle('range-bundle.mjs', 'import {atLeast} from \'stepweave/validation\'; export const step=atLeast(3)')
		assert.match(rangeBundle, /notAtLeast/)
		assert.doesNotMatch(rangeBundle, /notNumber|notBigint|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notMultipleOf|notText|notArray|neverAccepted|Accept any value/)
		const multipleBundle = await bundle('multiple-bundle.mjs', 'import {multipleOf} from \'stepweave/validation\'; export const step=multipleOf(0.1)')
		assert.match(multipleBundle, /notMultipleOf/)
		assert.doesNotMatch(multipleBundle, /notNumber|notBigint|notAtLeast|notAtMost|notGreaterThan|notLessThan|notFinite|notInteger|notSafeInteger|notNaN|notText|notArray|neverAccepted|Accept any value/)
		const regexBundle = await bundle('regex-bundle.mjs', 'import {createBuilder} from \'stepweave\'; import {matches} from \'stepweave/validation\'; export const p=createBuilder({matches}).input().matches(/a/g)')
		assert.match(regexBundle, /notMatches/)
		assert.doesNotMatch(regexBundle, /notIncludes|notHas|notStartsWith|notEndsWith|notText|notArray|notMultipleOf/)
		writeFileSync(join(work, 'regex-bundled.mjs'), regexBundle)
		writeFileSync(join(work, 'regex-bundled-test.mjs'), 'import assert from \'node:assert/strict\'; import {p} from \'./regex-bundled.mjs\'; assert.deepEqual(p.execute(\'a\'),{ok:true,value:\'a\'}); assert.deepEqual(p.execute(\'a\'),{ok:true,value:\'a\'}); assert.deepEqual(p.definition.steps[0].params,[\'a\',\'g\'])')
		run(process.execPath, ['regex-bundled-test.mjs'])
		writeFileSync(join(work, 'bundled.mjs'), registryBundle)
		writeFileSync(join(work, 'bundled-test.mjs'), 'import assert from \'node:assert/strict\'; import {p} from \'./bundled.mjs\'; assert.deepEqual(p.execute(\'hi\'),{ok:true,value:\'hi\'})')
		run(process.execPath, ['bundled-test.mjs'])
	}
	consumer.dependencies['@standard-schema/spec'] = '1.1.0'
	install()
	writeFileSync(join(work, 'schema.mts'), `
import type {StandardSchemaV1} from '@standard-schema/spec'
import {createBuilder} from 'stepweave'
import {string, minLength} from 'stepweave/validation'
import {toStandardSchema} from 'stepweave/standard-schema'
const pipeline=createBuilder({string,minLength}).string().minLength(2)
const schema=toStandardSchema(pipeline, issue=>issue.cause.code)
const standard:StandardSchemaV1<unknown,string>=schema
const exact:StandardSchemaV1.Result<string>=schema['~standard'].validate(1)
void [standard,exact]
`)
	assert(existsSync(join(work, 'node_modules/@standard-schema/spec')))
	compile('schema.mts')
	// Handwritten public examples may import the optional Standard Schema peer.
	const handwrittenSnippets = []
	for (const file of ['../../README.md', 'README.md', '../../docs/guide.md', '../../docs/index.md', '../../docs/concepts.md', '../../docs/compatibility.md']) {
		const source = readFileSync(join(directory, file), 'utf8')
		for (const match of source.matchAll(/^```(?:ts|typescript)[ \t]*\r?\n([\s\S]*?)^```[ \t]*\r?$/gm)) {
			const name = `handwritten-example-${handwrittenSnippets.length}.mts`
			writeFileSync(join(work, name), match[1])
			handwrittenSnippets.push(name)
			run(process.execPath, [name])
		}
	}
	assert(handwrittenSnippets.length > 0, 'Expected handwritten TypeScript examples')
	compile(...handwrittenSnippets)
	process.stdout.write(`Verified ${handwrittenSnippets.length} handwritten documentation examples against exact tarball.\n`)
	run(process.execPath, ['smoke.mjs'])
	if (!runtimeOnly && process.env.STEPWEAVE_TARBALL_OUTPUT) {
		mkdirSync(process.env.STEPWEAVE_TARBALL_OUTPUT, { recursive: true })
		copyFileSync(artifact, join(process.env.STEPWEAVE_TARBALL_OUTPUT, file))
	}
	process.stdout.write(runtimeOnly ? 'Verified exact packed runtime with and without optional peer.\n' : 'Verified packed Stepweave runtime, declarations, optional peer, tree shaking, and export boundaries.\n')
}
finally {
	rmSync(work, { recursive: true, force: true })
}
