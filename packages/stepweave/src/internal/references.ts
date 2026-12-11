import type { Definition, PipelineDefinition, Result } from './core'

export interface RecursiveMetadata { readonly kind: 'binding' | 'reference', readonly id: symbol }
export interface ExecutionContext {
	readonly id: symbol
	readonly evaluate: (input: unknown) => Result<unknown, unknown>
}

// Only graphs with an unresolved lexical reference occupy this map. Every
// child is already configured, so propagation is bottom-up, not a graph walk.
const freeReferences = new WeakMap<Definition | PipelineDefinition, symbol>()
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

export function initializeReferences(definition: Definition | PipelineDefinition): void {
	const recursive = 'steps' in definition ? undefined : definition.recursive
	const children = 'steps' in definition ? definition.steps : definition.children.map(child => child.definition)
	let free = recursive?.kind === 'reference' ? recursive.id : undefined
	for (const child of children) {
		const id = freeReferences.get(child)
		if (id === undefined)
			continue
		if (free !== undefined && free !== id)
			throw new TypeError('Multiple unresolved recursive bindings')
		free = id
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
	}
}

export function requireConfigurableReference(definition: Definition | PipelineDefinition): void {
	const id = freeReferences.get(definition)
	if (id !== undefined && id !== configuring)
		throw new TypeError('Recursive reference outside lexical binding')
}

export function requireExecutionReference(definition: Definition | PipelineDefinition, context?: ExecutionContext): void {
	const id = freeReferences.get(definition)
	if (id !== undefined && (context?.id !== id || !liveContexts.has(context)))
		throw new TypeError('Unbound recursive reference')
}
