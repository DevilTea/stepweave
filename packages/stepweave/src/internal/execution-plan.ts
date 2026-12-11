import type { Definition, PipelineDefinition, Result } from './core'
import type { LoweringContext, ValueExecutor } from './lowering'
import type { Pipeline } from './pipeline'
import { isOwnedPipeline, requireDeclaredCode, success, verifyResult } from './core'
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
	function pipelineRunner(definition: PipelineDefinition, depth: number): Runner | undefined {
		if (++count > 256 || depth > 32 || definition.mode !== 'sync')
			return undefined
		const runs: Runner[] = []
		for (const step of definition.steps) {
			const run = stepRunner(step, depth + 1)
			if (!run)
				return undefined
			runs.push(run)
		}
		return (input) => {
			let result: Result<unknown, unknown> = success(input)
			for (const run of runs) {
				// Even skipped success-channel steps cross the pipeline's checked
				// Result boundary. No second execution on failure or exception.
				result = verifyResult(result.ok ? run(result.value) : result)
			}
			return result
		}
	}
	function stepRunner(definition: Definition, depth: number): Runner | undefined {
		if (++count > 256 || depth > 32 || definition.mode !== 'sync' || definition.channel !== 'success' || definition.recursive || definition.cases)
			return undefined
		const nested = getNestedPipelineDefinition(definition)
		if (nested)
			return pipelineRunner(nested, depth + 1)
		const recipe = getLowering(definition)
		if (!recipe)
			return undefined
		const context: LoweringContext = {
			child: (step) => {
				const run = stepRunner(step.definition, depth + 1)
				// Child result verification is the same extra boundary as a
				// framework-owned child handle, not the Step's own check.
				return run && ((input: unknown) => verifyResult(run(input)))
			},
		}
		const run = recipe(context)
		if (!run)
			return undefined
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
