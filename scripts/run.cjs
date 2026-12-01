const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
process.chdir(root);
let playwrightDir;
try {
  playwrightDir = path.dirname(require.resolve('playwright/package.json'));
} catch {
  // На этом компьютере Playwright уже входит в среду Codex.
  playwrightDir = path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
  if (!fs.existsSync(path.join(playwrightDir, 'cli.js'))) {
    console.error('Playwright не найден. Установите зависимости: npm install (или pnpm install).');
    process.exit(1);
  }
}
const env = { ...process.env, NODE_PATH: [path.dirname(playwrightDir), process.env.NODE_PATH].filter(Boolean).join(path.delimiter) };
const args = process.argv.slice(2);
const currentFileIndex = args.indexOf('--current-file');
if (currentFileIndex !== -1) {
  const selectedFile = args[currentFileIndex + 1];
  const absolute = selectedFile && path.resolve(root, selectedFile);
  const relative = absolute && path.relative(path.join(root, 'tests'), absolute);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative) || !relative.endsWith('.spec.js') || !fs.existsSync(absolute)) {
    console.error('Откройте файл теста *.spec.js из папки tests и повторите запуск текущего файла.');
    process.exit(1);
  }
  args.splice(currentFileIndex, 2);
  // Playwright принимает фильтр пути как регулярное выражение; нормализуем Windows-путь.
  const fileFilter = path.relative(root, absolute).split(path.sep).join('/').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  args.unshift(fileFilter);
}
if (args[0] === 'report') {
  const latest = path.join(root, 'artifacts/latest.json');
  if (!fs.existsSync(latest)) {
    console.error('Отчёта пока нет. Сначала запустите тесты.');
    process.exit(1);
  }
  const { directory } = JSON.parse(fs.readFileSync(latest, 'utf8'));
  const report = path.resolve(root, directory, 'report');
  process.exit(spawnSync(process.execPath, [path.join(playwrightDir, 'cli.js'), 'show-report', report, '--host', '127.0.0.1'], { env, stdio: 'inherit' }).status ?? 1);
}

// Новый каталог на каждый запуск сохраняет старые отчёты и скриншоты.
const runId = new Date().toISOString().replace(/[:.]/g, '-') + '-' + process.pid;
const directory = path.join('artifacts', runId);
fs.mkdirSync(path.join(root, directory), { recursive: true });
env.SPAS_RUN_DIR = path.join(root, directory);
const result = spawnSync(process.execPath, [path.join(playwrightDir, 'cli.js'), 'test', ...args], { env, stdio: 'inherit' });
const summary = path.join(root, directory, 'summary.html');
if (fs.existsSync(summary)) {
  fs.writeFileSync(path.join(root, 'artifacts/latest.json'), JSON.stringify({ directory, runId }, null, 2));
  console.log(`\nПонятный отчёт: ${summary}`);
  console.log('Подробный отчёт Playwright: npm run report (или node scripts/run.cjs report).');
} else {
  console.error('Отчёт не создан: тесты не стартовали. Посмотрите ошибку выше.');
}
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
