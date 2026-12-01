const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const frontend = process.env.SPAS_FRONTEND_DIR || 'D:\\Programs\\Codex\\spas\\frontend-dev\\frontend-dev';
const script = path.join(frontend, 'scripts', 'start-mock.cjs');
if (!fs.existsSync(script)) {
  console.error(`Скрипт сайта не найден: ${script}\nУкажите папку фронтенда в SPAS_FRONTEND_DIR.`);
  process.exit(1);
}
console.log(`Папка сайта: ${frontend}\nАдрес: http://127.0.0.1:3000\nДождитесь compiled successfully. Для остановки нажмите Ctrl+C.`);
const child = spawn(process.execPath, [script], { cwd: frontend, stdio: 'inherit' });
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
