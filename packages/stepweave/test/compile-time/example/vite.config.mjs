import { stepweaveCompile } from 'stepweave/vite'
import { defineConfig } from 'vite'

export default defineConfig({
	plugins: [stepweaveCompile()],
	build: { ssr: 'main.ts', outDir: 'dist', minify: false, rollupOptions: { external: [/^stepweave/] } },
})
