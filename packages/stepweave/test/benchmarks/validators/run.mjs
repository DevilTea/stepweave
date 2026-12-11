import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { arch, cpus, platform, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { adapters, fixtures, measurement, valcheckerCommit } from './fixtures.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../../../../..')
const options = parseArgs({
	options: {
		'help': { type: 'boolean' },
		'verify-only': { type: 'boolean' },
		'scenario': { type: 'string', multiple: true },
		'output': { type: 'string' },
		'stepweave-tarball': { type: 'string' },
		'valchecker-dir': { type: 'string' },
	},
}).values

function run(command, args, cwd, capture = false) {
	const result = spawnSync(command, args, {
		cwd,
		encoding: 'utf8',
		stdio: capture ? ['ignore', 'pipe', 'inherit'] : ['ignore', 'inherit', 'inherit'],
	})
	if (result.error)
		throw result.error
	if (result.status !== 0)
		throw new Error(`${command} ${args.join(' ')} failed (${result.signal ?? result.status})`)
	return result.stdout?.trim()
}

function hash(path) {
	return createHash('sha256')
		.update(readFileSync(path))
		.digest('hex')
}

function manifest(path) {
	return JSON.parse(readFileSync(path, 'utf8'))
}

function prepareConsumer(temp) {
	const consumer = join(temp, 'consumer')
	mkdirSync(consumer)
	for (const file of ['package.json', 'pnpm-lock.yaml'])
		copyFileSync(join(here, 'consumer', file), join(consumer, file))
	for (const policy of ['.npmrc', 'pnpm-workspace.yaml'])
		copyFileSync(join(root, policy), join(consumer, policy))
	for (const file of ['adapters.mjs', 'cell.mjs', 'fixtures.mjs'])
		copyFileSync(join(here, file), join(consumer, file))
	run('pnpm', ['install', '--frozen-lockfile', '--ignore-scripts'], consumer)
	return consumer
}

function prepareStepweave(temp, consumer) {
	let tarball = options['stepweave-tarball'] && resolve(options['stepweave-tarball'])
	if (!tarball) {
		run('pnpm', ['build'], root)
		run('pnpm', ['pack', '--pack-destination', temp], join(root, 'packages/stepweave'))
		const archives = readdirSync(temp)
			.filter(name => name.endsWith('.tgz'))
		assert.equal(archives.length, 1)
		tarball = join(temp, archives[0])
	}
	const pkg = join(consumer, 'node_modules', 'stepweave')
	mkdirSync(pkg)
	run('tar', ['-xzf', tarball, '--strip-components=1', '-C', pkg], consumer)
	const info = manifest(join(pkg, 'package.json'))
	assert.equal(info.name, 'stepweave')
	return {
		version: info.version,
		sha256: hash(tarball),
		...(options['stepweave-tarball']
			? {}
			: {
					commit: run('git', ['rev-parse', 'HEAD'], root, true),
					dirty: Boolean(run('git', ['status', '--porcelain'], root, true)),
				}),
	}
}

function prepareValchecker(temp) {
	const checkout = join(temp, 'valchecker')
	if (options['valchecker-dir']) {
		run('git', ['clone', '--quiet', '--no-checkout', '--shared', resolve(options['valchecker-dir']), checkout], temp)
		run('git', ['checkout', '--quiet', '--detach', valcheckerCommit], checkout)
	}
	else {
		run('git', ['init', '--quiet', checkout], temp)
		run('git', ['fetch', '--quiet', '--depth=1', 'https://github.com/DevilTea/valchecker.git', valcheckerCommit], checkout)
		run('git', ['checkout', '--quiet', '--detach', 'FETCH_HEAD'], checkout)
	}
	assert.equal(run('git', ['rev-parse', 'HEAD'], checkout, true), valcheckerCommit)
	run('pnpm', ['install', '--frozen-lockfile'], checkout)
	run('pnpm', ['--filter', 'valchecker...', 'build'], checkout)
	const pkg = join(checkout, 'packages/valchecker')
	const info = manifest(join(pkg, 'package.json'))
	return {
		entry: pathToFileURL(join(pkg, info.exports['.'].import)).href,
		metadata: { version: info.version, commit: valcheckerCommit, lockSha256: hash(join(checkout, 'pnpm-lock.yaml')) },
	}
}

function reportCases(consumer, entry, scenarios) {
	const rows = []
	const batches = options['verify-only'] ? 1 : measurement.batches
	for (let batch = 0; batch < batches; batch++) {
		for (const [index, scenario] of scenarios.entries()) {
			process.stderr.write(`Batch ${batch + 1}/${batches} ${scenario}\n`)
			const offset = (index + batch) % adapters.length
			const order = [...adapters.slice(offset), ...adapters.slice(0, offset)]
			for (const adapter of order) {
				const flags = options['verify-only'] ? ['verify'] : []
				const row = JSON.parse(run(process.execPath, ['cell.mjs', adapter, scenario, entry, ...flags], consumer, true))
				rows.push({ batch, ...row })
			}
		}
	}
	return rows
}

function summarize(rows, scenarios) {
	if (options['verify-only'])
		return []
	return scenarios.map(scenario => ({
		scenario,
		medianNsPerBatchMean: Object.fromEntries(adapters.map((adapter) => {
			const cells = rows.filter(row => row.adapter === adapter && row.scenario === scenario)
			return [adapter, cells.reduce((sum, cell) => sum + cell.medianNs, 0) / cells.length]
		})),
	}))
}

function main() {
	if (options.help) {
		process.stdout.write(`Usage: pnpm bench:validators [options]
  --verify-only               Check all selected fixtures without timing
  --scenario NAME             Select a fixture, repeatable
  --output PATH               JSON report path, relative to the working directory
  --stepweave-tarball PATH     Use an existing Stepweave pnpm pack artifact
  --valchecker-dir PATH        Use a local Git object source for the pinned commit

Fixtures: ${Object.keys(fixtures)
	.join(', ')}
`)
		return
	}
	const scenarios = [...new Set(options.scenario ?? Object.keys(fixtures))]
	for (const name of scenarios)
		assert(Object.hasOwn(fixtures, name), `Unknown scenario: ${name}`)
	const target = options.output
		? resolve(options.output)
		: join(root, 'reports', options['verify-only'] ? 'validator-verify.json' : 'validator-comparison.json')
	const temp = mkdtempSync(join(tmpdir(), 'stepweave-validators-'))
	try {
		const consumer = prepareConsumer(temp)
		const stepweave = prepareStepweave(temp, consumer)
		const valchecker = prepareValchecker(temp)
		const packages = Object.fromEntries(['zod', 'valibot'].map(name => [name, manifest(join(consumer, 'node_modules', name, 'package.json')).version]))
		const rows = reportCases(consumer, valchecker.entry, scenarios)
		const summary = summarize(rows, scenarios)
		const result = {
			format: 1,
			mode: options['verify-only'] ? 'verify' : 'timing',
			host: { node: process.version, platform: platform(), architecture: arch(), cpu: cpus()[0]?.model },
			versions: { stepweave, ...packages, valchecker: valchecker.metadata, consumerLockSha256: hash(join(consumer, 'pnpm-lock.yaml')) },
			measurement,
			adapters,
			scenarios,
			summary,
			rows,
		}
		mkdirSync(dirname(target), { recursive: true })
		writeFileSync(target, `${JSON.stringify(result, null, '\t')}\n`)
		if (summary.length > 0) {
			// eslint-disable-next-line no-console -- Print the comparison table for CLI use.
			console.table(Object.fromEntries(summary.map(({ scenario, medianNsPerBatchMean }) => [
				scenario,
				Object.fromEntries(Object.entries(medianNsPerBatchMean)
					.map(([key, ns]) => [key, Math.round(ns)])),
			])))
		}
		process.stdout.write(`Verified ${rows.length} cells. Report saved to ${target}\n`)
	}
	finally {
		rmSync(temp, { recursive: true, force: true })
	}
}

main()
