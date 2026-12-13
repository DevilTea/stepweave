import type { Definition, PipelineDefinition, Result } from './core'
import type { LoweringContext, ValueExecutor } from './lowering'
import type { Pipeline } from './pipeline'
import { getDirectRuntime, isOwnedPipeline, requireDeclaredCode, success, verifyResult } from './core'
import { getLowering } from './lowering'
import { getNestedPipelineDefinition } from './pipeline'
import { requireExecutionReference } from './references'

type Runner = ValueExecutor<unknown, unknown, unknown>
type Prepared<I, O, E> = { readonly kind: 'plan', readonly execute: ValueExecutor<I, O, E> } | { readonly kind: 'interpreter', readonly execute: (input: I) => Result<O, E> | Promise<Result<O, E>> }

// Internal, explicitly prepared candidate. Public execute/asStep remain the
// reference interpreter; unsupported graphs never start partial execution.
export function prepareExecutionPlan<I, O, E>(pipeline: Pipeline<I, O, E, 'sync' | 'async'>): Prepared<I, O, E> {
	if (!isOwnedPipeline(pipeline))
		throw new TypeError('Unowned Pipeline')
	requireExecutionReference(pipeline.definition)
	const fallback = () => ({ kind: 'interpreter' as const, execute: pipeline.execute })
	if (pipeline.mode !== 'sync')
		return fallback()
	let count = 0
	// Runners whose Result the interpreter does not check again at a Pipeline
	// step or a child handle: bound leaves (Round 62) and nested Pipelines,
	// whose own steps already apply their checks.
	const unchecked = new WeakSet<Runner>()
	function pipelineRunner(definition: PipelineDefinition, depth: number): Runner | undefined {
		if (++count > 256 || depth > 32 || definition.mode !== 'sync')
			return undefined
		const runs: Runner[] = []
		const checked: boolean[] = []
		for (const step of definition.steps) {
			const run = stepRunner(step, depth + 1)
			if (!run)
				return undefined
			runs.push(run)
			checked.push(!unchecked.has(run))
		}
		return (input) => {
			let result: Result<unknown, unknown> = success(input)
			for (let index = 0; index < runs.length; index++) {
				const next: Result<unknown, unknown> = result.ok ? runs[index]!(result.value) : result
				// Even skipped success-channel steps cross the pipeline's checked
				// Result boundary, except at a bound leaf or a nested Pipeline,
				// which the interpreter does not check there either (Round 62).
				// No second execution on failure or exception.
				result = checked[index] ? verifyResult(next) : next
			}
			return result
		}
	}
	function stepRunner(definition: Definition, depth: number): Runner | undefined {
		if (++count > 256 || depth > 32 || definition.mode !== 'sync' || definition.channel !== 'success' || definition.recursive || definition.cases)
			return undefined
		const nested = getNestedPipelineDefinition(definition)
		if (nested) {
			const run = pipelineRunner(nested, depth + 1)
			if (run)
				unchecked.add(run)
			return run
		}
		const recipe = getLowering(definition)
		if (!recipe)
			return undefined
		const context: LoweringContext = {
			child: (step) => {
				const run = stepRunner(step.definition, depth + 1)
				if (!run || unchecked.has(run))
					return run
				// Child result verification is the same extra boundary as a
				// framework-owned child handle, not the Step's own check. As in
				// the interpreter, a handle to a bound leaf or a nested Pipeline
				// calls it directly (Round 62).
				return (input: unknown) => verifyResult(run(input))
			},
		}
		const run = recipe(context)
		if (!run)
			return undefined
		// Nested Pipelines returned above, so only a bound leaf exposes a
		// direct runtime here. Its trusted kernel returns one fresh Result and
		// the interpreter skips the per-call check (Round 62); an own leaf
		// still requires a declared failure code.
		if (getDirectRuntime(definition)) {
			const codes = definition.failures
			const bound: Runner = definition.failurePolicy === 'own' && codes
				? (input) => {
						const result = run(input)
						if (!result.ok)
							requireDeclaredCode(codes, result.error)
						return result
					}
				: run
			unchecked.add(bound)
			return bound
		}
		if (definition.failurePolicy === 'project') {
			return (input) => {
				const result = run(input)
				// Each trusted recipe returns its own fresh Result. Remember
				// whether it originated as a Failure before observable checks.
				const issuedFailure = !result.ok
				verifyResult(result)
				if (!result.ok && !issuedFailure)
					throw new TypeError('unrecognized failure result')
				return result
			}
		}
		if (definition.failurePolicy === 'own' && definition.failures) {
			const codes = definition.failures
			return (input) => {
				const result = verifyResult(run(input))
				if (!result.ok)
					requireDeclaredCode(codes, result.error)
				return result
			}
		}
		return undefined
	}
	const run = pipelineRunner(pipeline.definition, 0)
	if (!run)
		return fallback()
	return { kind: 'plan', execute: run as ValueExecutor<I, O, E> }
}
