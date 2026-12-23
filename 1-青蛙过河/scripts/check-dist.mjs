// 发布前检查 dist/：入口文件、体积、外部请求、绝对路径
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const ZIP_MAX = 50 * 1024 * 1024;
const BUDGET = 10 * 1024 * 1024;
let errors = 0;
let warns = 0;
const err = (m) => { errors++; console.error('✗', m); };
const warn = (m) => { warns++; console.warn('!', m); };

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  err('dist/index.html 不存在，请先 npm run build');
  process.exit(1);
}

const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    fs.statSync(p).isDirectory() ? walk(p) : files.push(p);
  }
})(DIST);

const total = files.reduce((s, f) => s + fs.statSync(f).size, 0);
const mb = (b) => (b / 1024 / 1024).toFixed(2) + ' MB';
console.log(`文件数 ${files.length}，未压缩总大小 ${mb(total)}`);
if (total > ZIP_MAX) err(`超过 50MB 上限`);
else if (total > BUDGET) warn(`超过 10MB 自定预算，建议压缩资源`);

const extRe = /(?:src|href)\s*=\s*["'](https?:)?\/\/[^"']+|url\(\s*["']?https?:\/\/|fetch\(\s*["']https?:\/\/|import\s*\(\s*["']https?:\/\//g;
for (const f of files.filter((f) => /\.(html|css|js)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8');
  const rel = path.relative(DIST, f);
  const hits = s.match(extRe);
  if (hits) warn(`${rel} 含外部资源引用（容器可能禁止联网）：${[...new Set(hits)].slice(0, 3).join(' | ')}`);
  if (f.endsWith('.html') && /(?:src|href)=["']\/(?!\/)/.test(s)) err(`${rel} 含根路径 "/" 引用，ZIP 中会加载失败，请用相对路径`);
}
for (const f of files) {
  const sz = fs.statSync(f).size;
  if (sz > 2 * 1024 * 1024) warn(`大文件 ${path.relative(DIST, f)} ${mb(sz)}`);
}

console.log(errors ? `检查失败：${errors} 个错误，${warns} 个警告` : `检查通过（${warns} 个警告）`);
process.exit(errors ? 1 : 0);
