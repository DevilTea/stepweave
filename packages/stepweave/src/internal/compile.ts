import type { Definition, PipelineDefinition } from './core'
import type { Pipeline } from './pipeline'
import { trim } from '../steps/text/trim/trim'
import { minLength } from '../validation/length/minLength/minLength'
import { boolean } from '../validation/primitives/boolean/boolean'
import { number } from '../validation/primitives/number/number'
import { string } from '../validation/primitives/string/string'
import { array } from '../validation/structures/array/array'
import { object } from '../validation/structures/object/object'
import { strictObject } from '../validation/structures/strictObject/strictObject'
import { getOperationIdentity, isOwnedPipeline } from './core'
import { getNestedPipelineDefinition } from './pipeline'

// Spike: build-time code generation for a closed set of built-in Steps.
// The generated executor must perform the same observable operations as the
// interpreter (Proxy traps, getter reads, output and issue shapes, issue
// order). Anything outside the closed set makes generation decline, and the
// caller keeps the interpreter for that schema.

class Unsupported extends Error {}

type Kind = 'string' | 'number' | 'boolean' | 'trim' | 'minLength' | 'object' | 'strictObject' | 'array'
const identities = new Map<symbol | undefined, Kind>([
	[getOperationIdentity(string), 'string'],
	[getOperationIdentity(number), 'number'],
	[getOperationIdentity(boolean), 'boolean'],
	[getOperationIdentity(trim), 'trim'],
	[getOperationIdentity(minLength), 'minLength'],
	[getOperationIdentity(object), 'object'],
	[getOperationIdentity(strictObject), 'strictObject'],
	[getOperationIdentity(array), 'array'],
])

function literal(value: unknown): string {
	if (typeof value === 'string')
		return JSON.stringify(value)
	if (typeof value === 'number') {
		if (Object.is(value, -0))
			return '-0'
		return Number.isNaN(value) ? 'NaN' : value === Infinity ? 'Infinity' : value === -Infinity ? '-Infinity' : String(value)
	}
	throw new Unsupported('literal')
}

function policyOf(definition: Definition, index: number): 'fail-fast' | 'collect-all' {
	const policy = definition.params.length > index ? definition.params[index] : 'fail-fast'
	if (policy !== 'fail-fast' && policy !== 'collect-all')
		throw new Unsupported('policy')
	return policy
}

// The issue list is created with its first issue, so a passing call
// allocates no list.
function addIssue(issue: string): string {
	return `if (I === undefined) I = [${issue}]; else I.push(${issue})`
}

// "__proto__" is the one key that must be computed in an object literal;
// any other quoted key defines an own data property as it is.
function propertyKey(key: string): string {
	return key === '__proto__' ? `[${literal(key)}]` : literal(key)
}

class Emitter {
	private next = 0
	structures = 0
	readonly prelude: string[] = []
	readonly lines: string[] = []
	id(prefix: string): string {
		return `${prefix}${this.next++}`
	}

	line(text: string): void {
		this.lines.push(text)
	}

	// Pushes one issue with the full path and jumps to the failure label.
	reject(path: readonly string[], code: string, payload: string, fail: string): void {
		this.line(`${addIssue(`{ path: [${path.join(', ')}], cause: { code: ${JSON.stringify(code)}, payload: ${payload} } }`)}; break ${fail}`)
	}

	pipeline(definition: PipelineDefinition, input: string, path: readonly string[], fail: string): string {
		if (definition.mode !== 'sync')
			throw new Unsupported('async')
		let value = input
		for (const step of definition.steps)
			value = this.step(step, value, path, fail)
		return value
	}

	child(definition: Definition | PipelineDefinition, input: string, path: readonly string[], fail: string): string {
		if ('kind' in definition)
			return this.pipeline(definition, input, path, fail)
		return this.step(definition, input, path, fail)
	}

	step(definition: Definition, input: string, path: readonly string[], fail: string): string {
		if (definition.mode !== 'sync' || definition.channel !== 'success' || definition.recursive || definition.cases)
			throw new Unsupported('shape')
		const nested = getNestedPipelineDefinition(definition)
		if (nested)
			return this.pipeline(nested, input, path, fail)
		const kind = identities.get(getOperationIdentity(definition))
		switch (kind) {
			case 'string':
			case 'number':
			case 'boolean': {
				const code = kind === 'string' ? 'notText' : kind === 'number' ? 'notNumber' : 'notBoolean'
				this.line(`if (typeof ${input} !== ${JSON.stringify(kind)}) { ${this.capture(() => this.reject(path, code, `{ value: ${input} }`, fail))} }`)
				return input
			}
			case 'trim': {
				const out = this.id('t')
				this.line(`const ${out} = ${input}.trim()`)
				return out
			}
			case 'minLength': {
				const minimum = definition.params[0]
				if (typeof minimum !== 'number')
					throw new Unsupported('minLength')
				const length = this.id('l')
				this.line(`const ${length} = ${input}.length`)
				this.line(`if (!(${length} >= ${literal(minimum)})) { ${this.capture(() => this.reject(path, 'notMinLength', `{ value: ${input}, minimum: ${literal(minimum)}, length: ${length} }`, fail))} }`)
				return input
			}
			case 'object':
			case 'strictObject':
				return this.object(definition, kind === 'strictObject', input, path, fail)
			case 'array':
				return this.array(definition, input, path, fail)
			default:
				throw new Unsupported('operation')
		}
	}

	capture(emit: () => void): string {
		const start = this.lines.length
		emit()
		return this.lines.splice(start)
			.join('; ')
	}

	// Runs one child under the structure's policy. Fail-fast jumps straight
	// to the structure's failure; collect-all marks the structure failed and
	// goes on with the next child.
	guarded(policy: 'fail-fast' | 'collect-all', bad: string, fail: string, body: (childFail: string, done: string) => void): void {
		if (policy === 'fail-fast') {
			const done = this.id('d')
			this.line(`${done}: {`)
			body(fail, done)
			this.line(`}`)
			return
		}
		const done = this.id('d')
		const childFail = this.id('f')
		this.line(`${done}: { ${childFail}: {`)
		body(childFail, done)
		this.line(`} ${bad} = true }`)
	}

	object(definition: Definition, strict: boolean, input: string, path: readonly string[], fail: string): string {
		this.structures++
		const policy = policyOf(definition, 1)
		const keys = definition.children.map(child => child.role)
		if (keys.some(key => typeof key !== 'string'))
			throw new Unsupported('symbol key')
		this.line(`if (typeof ${input} !== 'object' || ${input} === null || Array.isArray(${input})) { ${this.capture(() => this.reject(path, 'notObject', `{ value: ${input} }`, fail))} }`)
		const bad = this.id('b')
		this.line(`let ${bad} = false`)
		if (strict) {
			const expected = this.id('K')
			const known = this.id('S')
			this.prelude.push(`const ${expected} = Object.freeze([${keys.map(literal)
				.join(', ')}])`, `const ${known} = new Set(${expected})`)
			const names = this.id('n')
			const symbols = this.id('y')
			const extras = this.id('x')
			// listOwnKeys, then the undeclared filter, as the interpreter does.
			this.line(`const ${names} = Object.getOwnPropertyNames(${input}); const ${symbols} = Object.getOwnPropertySymbols(${input})`)
			this.line(`const ${extras} = (${symbols}.length === 0 ? ${names} : ${names}.concat(${symbols})).filter(key => !${known}.has(key))`)
			const unexpected = addIssue(`{ path: [${path.join(', ')}], cause: { code: "unexpectedKeys", payload: { keys: Object.freeze(${extras}), expectedKeys: ${expected} } } }`)
			this.line(policy === 'fail-fast'
				? `if (${extras}.length) { ${unexpected}; break ${fail} }`
				: `if (${extras}.length) { ${unexpected}; ${bad} = true }`)
		}
		const values: string[] = []
		definition.children.forEach((child, index) => {
			const key = literal(keys[index])
			const value = this.id('v')
			values.push(value)
			this.line(`let ${value}`)
			this.guarded(policy, bad, fail, (childFail, done) => {
				const field = this.id('p')
				this.line(`if (!Object.hasOwn(${input}, ${key})) { ${this.capture(() => this.reject([...path, key], 'missingKey', `{ key: ${key} }`, childFail))} }`)
				this.line(`const ${field} = ${input}[${key}]`)
				const result = this.child(child.definition, field, [...path, key], childFail)
				this.line(`${value} = ${result}; break ${done}`)
			})
		})
		this.line(`if (${bad}) break ${fail}`)
		const out = this.id('o')
		this.line(`const ${out} = { ${keys.map((key, index) => `${propertyKey(key as string)}: ${values[index]}`)
			.join(', ')} }`)
		return out
	}

	array(definition: Definition, input: string, path: readonly string[], fail: string): string {
		this.structures++
		const policy = policyOf(definition, 1)
		const item = definition.children[0]!.definition
		this.line(`if (!Array.isArray(${input})) { ${this.capture(() => this.reject(path, 'notArray', `{ value: ${input} }`, fail))} }`)
		const bad = this.id('b')
		const length = this.id('n')
		const index = this.id('i')
		const out = this.id('a')
		this.line(`let ${bad} = false; const ${length} = ${input}.length; const ${out} = []`)
		this.line(`for (let ${index} = 0; ${index} < ${length}; ${index}++) {`)
		this.guarded(policy, bad, fail, (childFail, done) => {
			const element = this.id('e')
			this.line(`const ${element} = ${input}[${index}]`)
			const result = this.child(item, element, [...path, index], childFail)
			this.line(`${out}.push(${result}); break ${done}`)
		})
		this.line(`}`)
		this.line(`if (${bad}) break ${fail}`)
		return out
	}
}

// Returns the source of a factory expression: called with the interpreter
// fallback, it returns the generated executor. Undefined when the schema is
// outside the closed set.
export function generateExecutorFactory(pipeline: Pipeline<unknown, unknown, unknown, 'sync' | 'async'>): string | undefined {
	if (!isOwnedPipeline(pipeline) || pipeline.mode !== 'sync')
		return undefined
	const emitter = new Emitter()
	let value: string
	try {
		value = emitter.pipeline(pipeline.definition, 'input', [], 'F')
	}
	catch (error) {
		if (error instanceof Unsupported)
			return undefined
		throw error
	}
	// The interpreter checks the Result of every structure Step, and that
	// check looks up then. A then on Object.prototype is observable there, so
	// such a realm keeps the interpreter. Leaf-only graphs make no such
	// lookup. The intrinsic is captured once, as the interpreter's own
	// helpers are.
	return [
		'((fallback) => {',
		...(emitter.structures ? ['const hasOwn = Object.hasOwn, objectPrototype = Object.prototype'] : []),
		...emitter.prelude,
		'return function execute(input) {',
		...(emitter.structures ? ['if (hasOwn(objectPrototype, "then")) return fallback(input)'] : []),
		'let I',
		'F: {',
		...emitter.lines,
		`return { ok: true, value: ${value} }`,
		'}',
		'return { ok: false, error: I }',
		'}',
		'})',
	].join('\n')
}
