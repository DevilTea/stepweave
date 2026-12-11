import type { Result } from '../../index'
import { failure, success } from '../../index'

type Key = string | symbol
export interface ConflictPayload {
	readonly reason: 'differentValues' | 'differentReferences' | 'incompatiblePrototype' | 'incompatibleGraph'
	readonly leftValue: unknown
	readonly rightValue: unknown
	readonly branchIndices: readonly number[]
}
interface Conflict {
	readonly path: readonly Key[]
	readonly payload: ConflictPayload
}
interface Path {
	readonly parent: Path | undefined
	readonly key: Key
}
interface Source {
	readonly value: unknown
	readonly branch: number
}
interface Field extends Source {
	enumerable: boolean
}
interface Node {
	parent?: Node
	readonly prototype: object | null
	readonly branches: Set<number>
	readonly fields: Map<Key, Field>
}
interface Equation {
	left: Source
	right: Source
	path: Path | undefined
}

function representative(node: Node): Node {
	let root = node
	while (root.parent)
		root = root.parent
	while (node.parent) {
		const next = node.parent
		node.parent = root
		node = next
	}
	return root
}
function reference(value: unknown): value is object {
	return (typeof value === 'object' && value !== null) || typeof value === 'function'
}
function conflict(reason: ConflictPayload['reason'], { left, right, path }: Equation, branches: Iterable<number>): Result<never, Conflict> {
	const keys: Key[] = []
	for (let p = path; p; p = p.parent)
		keys.push(p.key)
	return failure({ path: Object.freeze(keys.reverse()), payload: { reason, leftValue: left.value, rightValue: right.value, branchIndices: Object.freeze([...new Set(branches)].sort((a, b) => a - b)) } })
}

// Each original object has one snapshot, and one membership set of the branches
// that reach it through plain-object edges. Merging equivalence classes may
// never identify two distinct objects within the same source branch.
export function mergeGraphs(outputs: readonly [unknown, ...unknown[]]): Result<unknown, Conflict> {
	if (outputs.every(value => Object.is(value, outputs[0])))
		return success(outputs[0])
	const nodes = new Map<object, Node | null>()
	function getNode(value: unknown): Node | null {
		if (!reference(value))
			return null
		const known = nodes.get(value)
		if (known !== undefined)
			return known
		const prototype: object | null = Object.getPrototypeOf(value)
		const node: Node | null = typeof value === 'object' && !Array.isArray(value) && (prototype === null || prototype === Object.prototype)
			? { prototype, branches: new Set(), fields: new Map() }
			: null
		nodes.set(value, node)
		return node
	}
	function snapshot(value: unknown, branch: number) {
		const pending = [value]
		while (pending.length) {
			const current = pending.pop()
			const node = getNode(current)
			if (!node || node.branches.has(branch))
				continue
			if (node.branches.size === 0) {
				// Membership is initially empty only before the snapshot is read.
				for (const key of Reflect.ownKeys(current as object)) {
					const descriptor = Object.getOwnPropertyDescriptor(current, key)
					if (descriptor)
						node.fields.set(key, { value: Reflect.get(current as object, key), enumerable: descriptor.enumerable === true, branch })
				}
			}
			node.branches.add(branch)
			for (const field of node.fields.values())
				pending.push(field.value)
		}
	}
	// A mismatch at the root can be reported without observing unrelated fields.
	const equations: Equation[] = []
	for (let i = 1; i < outputs.length; i++) {
		const left = { value: outputs[0], branch: 0 }
		const right = { value: outputs[i], branch: i }
		if (Object.is(left.value, right.value))
			continue
		const equation = { left, right, path: undefined }
		const a = getNode(left.value)
		const b = getNode(right.value)
		if (!a || !b)
			return conflict(reference(left.value) && reference(right.value) ? 'differentReferences' : 'differentValues', equation, [0, i])
		if (a.prototype !== b.prototype)
			return conflict('incompatiblePrototype', equation, [0, i])
		equations.push(equation)
	}
	outputs.forEach(snapshot)
	for (let i = 0; i < equations.length; i++) {
		const equation = equations[i]!
		const { left, right, path } = equation
		if (Object.is(left.value, right.value))
			continue
		const leftNode = getNode(left.value)
		const rightNode = getNode(right.value)
		if (!leftNode || !rightNode)
			return conflict(reference(left.value) && reference(right.value) ? 'differentReferences' : 'differentValues', equation, [left.branch, right.branch])
		const a = representative(leftNode)
		const b = representative(rightNode)
		if (a === b)
			continue
		if (a.prototype !== b.prototype)
			return conflict('incompatiblePrototype', equation, [...a.branches, ...b.branches])
		for (const branch of b.branches) {
			if (a.branches.has(branch))
				return conflict('incompatibleGraph', equation, [...a.branches, ...b.branches])
		}
		b.parent = a
		for (const branch of b.branches)
			a.branches.add(branch)
		for (const [key, other] of b.fields) {
			const field = a.fields.get(key)
			if (field) {
				field.enumerable ||= other.enumerable
				equations.push({ left: field, right: other, path: { parent: path, key } })
			}
			else {
				a.fields.set(key, other)
			}
		}
		// Release redundant group storage; all future lookups resolve to its representative.
		b.fields.clear()
		b.branches.clear()
	}
	const copies = new Map<Node, object>()
	const pending: Node[] = []
	function materialize(value: unknown): unknown {
		const node = getNode(value)
		if (!node)
			return value
		const root = representative(node)
		const existing = copies.get(root)
		if (existing)
			return existing
		const copy: object = Object.create(root.prototype)
		copies.set(root, copy)
		pending.push(root)
		return copy
	}
	const output = materialize(outputs[0])
	while (pending.length) {
		const node = pending.pop()!
		const copy = copies.get(node)!
		for (const [key, field] of node.fields)
			Object.defineProperty(copy, key, { value: materialize(field.value), enumerable: field.enumerable, writable: true, configurable: true })
	}
	return success(output)
}
