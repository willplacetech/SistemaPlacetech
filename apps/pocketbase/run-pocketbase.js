import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
const executable = path.join(
	directory,
	process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase',
);

const child = spawn(executable, process.argv.slice(2), {
	cwd: directory,
	stdio: 'inherit',
	windowsHide: true,
});

child.on('error', (error) => {
	console.error(`Unable to start PocketBase at ${executable}: ${error.message}`);
	process.exitCode = 1;
});

child.on('exit', (code) => {
	process.exitCode = code ?? 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => child.kill(signal));
}
