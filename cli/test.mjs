import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const testDir = path.join(dir, 'test');
const files = fs.readdirSync(testDir).filter(f => f.endsWith('.test.js')).sort().map(f => path.join(testDir, f));
const res = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', cwd: dir });
process.exit(res.status ?? 1);
