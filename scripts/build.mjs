import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const upstream = 'vendor/tikz-editor';

function run(command, args) {
	const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' });
	if (result.error) throw result.error;
	if (result.status !== 0) process.exit(result.status ?? 1);
}

const hasFile = file => existsSync(new URL('../' + file, import.meta.url));
if (!hasFile(upstream + '/package-lock.json')) {
	run('git', ['submodule', 'update', '--init', '--recursive', '--', upstream]);
}
if (!hasFile(upstream + '/node_modules/.package-lock.json')) {
	const npm = process.env.npm_execpath;
	if (!npm) throw new Error('Run this script with npm run build.');
	run(process.execPath, [npm, 'ci', '--ignore-scripts', '--prefix', upstream]);
}

run(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit', '--skipLibCheck']);
run(process.execPath, ['esbuild.config.mjs', 'production']);
