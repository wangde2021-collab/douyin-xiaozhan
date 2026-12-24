// 把 dist/ 打成 release/<name>-v<version>-<时间>.zip（index.html 位于 ZIP 根目录）
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
fs.mkdirSync('release', { recursive: true });
const out = path.resolve('release', `${pkg.name}-v${pkg.version}-${stamp}.zip`);

execFileSync('zip', ['-r', '-q', '-X', '-9', out, '.'], { cwd: 'dist', stdio: 'inherit' });
const size = fs.statSync(out).size;
console.log(`已生成 ${path.relative(process.cwd(), out)}  ${(size / 1024 / 1024).toFixed(2)} MB`);
if (size >= 50 * 1024 * 1024) {
  console.error('✗ ZIP 超过 50MB 上限');
  process.exit(1);
}
