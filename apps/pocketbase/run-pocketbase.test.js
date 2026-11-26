import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const directory = path.dirname(fileURLToPath(import.meta.url));
const version = readFileSync(path.join(directory, '.pocketbase-version'), 'utf8').trim();

test('launcher runs the pinned PocketBase binary and forwards arguments', () => {
	const result = spawnSync(process.execPath, ['run-pocketbase.js', '--version'], {
		cwd: directory,
		encoding: 'utf8',
	});

	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, new RegExp(version.replaceAll('.', '\\.')));
});
