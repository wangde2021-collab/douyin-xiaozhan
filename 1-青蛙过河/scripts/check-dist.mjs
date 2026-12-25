// 发布前检查 dist/：入口文件、体积、外部请求、绝对路径
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const ZIP_MAX = 50 * 1024 * 1024;
const BUDGET = 10 * 1024 * 1024;
const FILE_BUDGET = 2 * 1024 * 1024;
let errors = 0;
let warns = 0;
const err = (message) => {
  errors++;
  console.error('✗', message);
};
const warn = (message) => {
  warns++;
  console.warn('!', message);
};

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  err('dist/index.html 不存在，请先 npm run build');
  process.exit(1);
}

const files = [];
(function walk(directory) {
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory, name);
    fs.statSync(file).isDirectory() ? walk(file) : files.push(file);
  }
})(DIST);

const total = files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
const mb = (bytes) => (bytes / 1024 / 1024).toFixed(2) + ' MB';
console.log(`文件数 ${files.length}，未压缩总大小 ${mb(total)}`);
if (total > ZIP_MAX) err('超过 50MB 上限');
else if (total > BUDGET) warn('超过 10MB 自定预算，建议压缩资源');

const externalPatterns = [
  /\b(?:src|href)\s*=\s*["'](?:https?:)?\/\/[^"']+/gi,
  /url\(\s*["']?(?:https?:)?\/\/[^)\s"']+/gi,
  /\bfetch\s*\(\s*["'`](?:https?:)?\/\//gi,
  /\bimport\s*\(\s*["'`](?:https?:)?\/\//gi,
  /\bnew\s+(?:WebSocket|EventSource|Worker|SharedWorker)\s*\(\s*["'`](?:(?:https?|wss?):)?\/\//gi,
  /\bimportScripts\s*\(\s*["'`](?:https?:)?\/\//gi,
  /\.(?:open|sendBeacon)\s*\(\s*(?:["'`]\w+["'`]\s*,\s*)?["'`](?:https?:)?\/\//gi,
];

for (const file of files.filter((name) => /\.(?:html|css|js)$/.test(name))) {
  const content = fs.readFileSync(file, 'utf8');
  const relative = path.relative(DIST, file);
  for (const pattern of externalPatterns) {
    pattern.lastIndex = 0;
    const hits = [...content.matchAll(pattern)].map(([match]) => match);
    if (hits.length) {
      err(`${relative} 含外部资源或网络请求：${[...new Set(hits)].slice(0, 3).join(' | ')}`);
    }
  }
  if (file.endsWith('.html') && /(?:src|href)=["']\/(?!\/)/.test(content)) {
    err(`${relative} 含根路径 "/" 引用，ZIP 中会加载失败，请用相对路径`);
  }
}

for (const file of files) {
  const size = fs.statSync(file).size;
  if (size > FILE_BUDGET) warn(`大文件 ${path.relative(DIST, file)} ${mb(size)}`);
}

console.log(errors || warns ? `检查失败：${errors} 个错误，${warns} 个警告` : '检查通过（0 个错误，0 个警告）');
process.exit(errors || warns ? 1 : 0);
