import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageDir = fileURLToPath(new URL('..', import.meta.url))
const reportsDir = fileURLToPath(new URL('../../../reports/', import.meta.url))

// Only public built files are available to the isolated consumer. The separate
// package-smoke test verifies the exact pnpm tarball and optional peer contract.
export async function withConsumer(run) {
	const directory = mkdtempSync(join(tmpdir(), 'stepweave-engineering-'))
	try {
		const target = join(directory, 'node_modules', 'stepweave')
		mkdirSync(target, { recursive: true })
		cpSync(join(packageDir, 'dist'), join(target, 'dist'), { recursive: true })
		cpSync(join(packageDir, 'package.json'), join(target, 'package.json'))
		return await run(directory)
	}
	finally {
		rmSync(directory, { recursive: true, force: true })
	}
}

export function writeReport(name, report) {
	mkdirSync(reportsDir, { recursive: true })
	writeFileSync(join(reportsDir, name), `${JSON.stringify(report, null, 2)}\n`)
}
