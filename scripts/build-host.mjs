import { execFileSync } from 'node:child_process';
import { copyFileSync, chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(join(tmpdir(), 'trpg-sea-'));
try {
  const target = execFileSync('rustc', ['-vV'], { encoding: 'utf8' }).match(/^host: (.+)$/m)?.[1];
  if (!target) throw new Error('Could not determine Rust host target');
  const extension = process.platform === 'win32' ? '.exe' : '';
  const binDir = join(root, 'apps/desktop/src-tauri/binaries');
  mkdirSync(binDir, { recursive: true });
  const output = join(binDir, `trpg-host-${target}${extension}`);
  const entry = join(temp, 'host.cjs');
  const blob = join(temp, 'sea.blob');
  await build({ entryPoints: [join(root, 'apps/host-server/src/index.ts')], outfile: entry, bundle: true, platform: 'node', format: 'cjs', target: 'node22' });
  const config = join(temp, 'sea.json');
  writeFileSync(config, JSON.stringify({ main: entry, output: blob, disableExperimentalSEAWarning: true }));
  execFileSync(process.execPath, ['--experimental-sea-config', config], { stdio: 'inherit' });
  copyFileSync(process.execPath, output);
  if (process.platform !== 'win32') chmodSync(output, 0o755);
  const postject = join(root, 'node_modules/postject/dist/cli.js');
  const args = [postject, output, 'NODE_SEA_BLOB', blob, '--sentinel-fuse', 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'];
  if (process.platform === 'darwin') args.push('--macho-segment-name', 'NODE_SEA');
  execFileSync(process.execPath, args, { stdio: 'inherit' });
  console.log(`Host executable: ${output}`);
} finally { rmSync(temp, { recursive: true, force: true }); }
