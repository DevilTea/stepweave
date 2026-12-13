import type { Definition, PipelineDefinition, Result } from './core'

export interface RecursiveMetadata { readonly kind: 'binding' | 'reference', readonly id: symbol }
export interface ExecutionContext {
	readonly id: symbol
	readonly evaluate: (input: unknown) => Result<unknown, unknown>
}

// Only graphs with an unresolved lexical reference occupy this map. Every
// child is already configured, so propagation is bottom-up, not a graph walk.
const freeReferences = new WeakMap<Definition | PipelineDefinition, symbol>()
// Set once the first unresolved reference is recorded and never cleared.
// Until then every lookup in freeReferences would miss, so configuration
// skips the lookups. It over-approximates after entries are collected,
// which only sends later configuration through the lookups again.
let hasRecordedFreeReference = false
let configuring: symbol | undefined
const liveContexts = new WeakSet<ExecutionContext>()

export function withExecutionContext<T>(context: ExecutionContext, execute: () => T): T {
	liveContexts.add(context)
	try {
		return execute()
	}
	finally { liveContexts.delete(context) }
}

export function requireLiveContext(context: ExecutionContext): void {
	if (!liveContexts.has(context))
		throw new TypeError('Unbound recursive reference')
}

export function withReference<T>(id: symbol, configure: () => T): T {
	const previous = configuring
	configuring = id
	try {
		return configure()
	}
	finally { configuring = previous }
}

function joinFreeReference(free: symbol | undefined, child: Definition | PipelineDefinition): symbol | undefined {
	const id = freeReferences.get(child)
	if (id === undefined)
		return free
	if (free !== undefined && free !== id)
		throw new TypeError('Multiple unresolved recursive bindings')
	return id
}

export function initializeReferences(definition: Definition | PipelineDefinition): void {
	const recursive = 'steps' in definition ? undefined : definition.recursive
	if (recursive === undefined && !hasRecordedFreeReference)
		return
	let free = recursive?.kind === 'reference' ? recursive.id : undefined
	// Children are read in place, without a mapped copy of their definitions.
	if ('steps' in definition) {
		for (const child of definition.steps)
			free = joinFreeReference(free, child)
	}
	else {
		for (const child of definition.children)
			free = joinFreeReference(free, child.definition)
	}
	if (recursive?.kind === 'binding') {
		if (free !== undefined && free !== recursive.id)
			throw new TypeError('Foreign recursive reference')
		return
	}
	if (free !== undefined) {
		if (definition.mode !== 'sync' || configuring !== free)
			throw new TypeError('Recursive reference outside synchronous lexical binding')
		freeReferences.set(definition, free)
		hasRecordedFreeReference = true
	}
}

export function requireConfigurableReference(definition: Definition | PipelineDefinition): void {
	if (!hasRecordedFreeReference)
		return
	const id = freeReferences.get(definition)
	if (id !== undefined && id !== configuring)
		throw new TypeError('Recursive reference outside lexical binding')
}

// A configured node's unresolved binding is recorded once, when its
// references are initialized, and never changes afterwards. Executors are
// reachable only after that initialization, so each may resolve the binding
// on first use (cached starts as null) and skip later map lookups when it has
// none. Returns the value to cache: undefined means no binding to check.
export function checkExecutionReference(definition: Definition | PipelineDefinition, cached: symbol | null, context?: ExecutionContext): symbol | undefined {
	const id = cached ?? freeReferences.get(definition)
	if (id !== undefined && (context?.id !== id || !liveContexts.has(context)))
		throw new TypeError('Unbound recursive reference')
	return id
}

export function requireExecutionReference(definition: Definition | PipelineDefinition, context?: ExecutionContext): void {
	const id = freeReferences.get(definition)
	if (id !== undefined && (context?.id !== id || !liveContexts.has(context)))
		throw new TypeError('Unbound recursive reference')
}
