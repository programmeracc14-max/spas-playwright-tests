const fs = require('node:fs');
const path = require('node:path');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = value => String(value ?? '').replace(/\u001b\[[0-9;]*m/g, '');
const names = { passed: 'ПРОЙДЕН', failed: 'НЕ ПРОЙДЕН', timedOut: 'ПРЕВЫШЕНО ВРЕМЯ', skipped: 'ПРОПУЩЕН', interrupted: 'ПРЕРВАН' };

function renderTest(row) {
  const expected = row.annotations.filter(a => a.type === 'Ожидаемый результат');
  const hints = row.status === 'passed' ? [] : row.annotations.filter(a => a.type === 'Пояснение ошибки');
  const failedStep = row.steps.find(step => step.error)?.title;
  const images = row.screenshots.map(s => `
    <figure><figcaption>${esc(s.name)}</figcaption>
      <a href="${esc(s.path)}"><img loading="lazy" src="${esc(s.path)}" alt="${esc(s.name)}"></a>
    </figure>`).join('');
  return `<article class="${row.status}">
    <h2><span>${names[row.status]}</span> ${esc(row.title)}</h2>
    <p>${row.group === 'stand' ? 'Исходный стенд — ответы не подменялись' : 'UI-сценарий — часть API имитируется тестом'} · ${(row.duration / 1000).toFixed(1)} сек.</p>
    ${expected.map(a => `<p><b>Ожидалось:</b> ${esc(a.description)}</p>`).join('')}
    ${failedStep ? `<p><b>Не выполнено ожидание на шаге:</b> ${esc(failedStep)}</p>` : ''}
    ${hints.map(a => `<p><b>Что это означает:</b> ${esc(a.description)}</p>`).join('')}
    <ol>${row.steps.map(s => `<li>${esc(s.title)}${s.error ? ' — ошибка на этом шаге' : ''}</li>`).join('')}</ol>
    ${row.errors.length ? `<details><summary>Технические подробности ошибки</summary>${row.errors.map(e=>`<pre>${esc(e.slice(0,2500))}</pre>`).join('')}</details>` : ''}
    <details><summary>Скриншоты действий (${row.screenshots.length})</summary><div class="images">${images}</div></details>
  </article>`;
}

class ReadableReporter {
  constructor(options) { this.runDir = options.runDir; this.rows = []; this.errors = []; }
  onBegin(config) { this.started = new Date(); this.baseURL = config.projects[0]?.use.baseURL; }
  onError(error) { this.errors.push(clean(error.message)); }
  saveScreenshots(attachments) {
    // Короткие пути нужны для открытия HTML двойным щелчком в Windows.
    const directory = path.join(this.runDir, 'screenshots');
    fs.mkdirSync(directory, { recursive: true });
    return attachments.filter(a => a.contentType === 'image/png' && a.path).map((a, index) => {
      const relative = `screenshots/${String(this.rows.length + 1).padStart(2, '0')}-${String(index + 1).padStart(2, '0')}.png`;
      const target = path.join(this.runDir, relative);
      if (path.resolve(a.path) !== path.resolve(target)) fs.copyFileSync(a.path, target);
      return { name: a.name, path: relative };
    });
  }
  onTestEnd(test, result) {
    const steps = [];
    function visit(step) {
      if (step.category === 'test.step') steps.push({ title: step.title, error: clean(step.error?.message) });
      for (const child of step.steps || []) visit(child);
    }
    result.steps.forEach(visit);
    this.rows.push({
      title: test.title, group: test.parent.project()?.name, status: result.status,
      duration: result.duration, annotations: [...test.annotations], steps,
      errors: result.errors.map(e => clean(e.message)),
      screenshots: this.saveScreenshots(result.attachments),
    });
  }
  onEnd(result) {
    fs.mkdirSync(this.runDir, { recursive: true });
    const counts = this.rows.reduce((r, row) => (r[row.status] = (r[row.status] || 0) + 1, r), {});
    const summary = `Всего: ${this.rows.length}. Пройдено: ${counts.passed || 0}. Не пройдено: ${(counts.failed || 0) + (counts.timedOut || 0)}. Пропущено: ${counts.skipped || 0}.`;
    const date = this.started.toLocaleString('ru-RU', { timeZone: 'Asia/Omsk' });
    const cards = this.rows.map(renderTest).join('\n');
    const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>СПАС — результат проверки мониторинга</title><style>body{font:16px/1.5 system-ui;background:#f3f5f8;color:#182332;max-width:1180px;margin:32px auto;padding:0 20px}header,article{background:white;border-radius:12px;padding:24px;margin:18px 0}article{border-left:6px solid #228354}article.failed,article.timedOut{border-color:#b83238}article.skipped{border-color:#9c772b}h1{margin-top:0}h2{font-size:20px}h2 span{font-size:12px;display:inline-block;padding:4px 8px;background:#edf0f5;border-radius:6px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#fff0f0;padding:16px}summary{cursor:pointer;font-weight:bold}.images{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}figure{margin:12px 0}img{width:100%;border:1px solid #ccd3de}figcaption{font-size:14px;margin-bottom:8px}a{color:#125eb8}</style><header><h1>Проверка экрана «Мониторинг»</h1><p>${esc(date)} (Омск) · ${esc(this.baseURL)}</p><p><strong>${esc(summary)}</strong> Итог запуска: ${esc(names[result.status] || result.status)}.</p><p>«Пройден» означает, что выполнены проверки в данном сценарии. Это не гарантия работы всего приложения. В группе scenarios сохранение имитирует тест; доступность настоящего обработчика проверяется только в stand.</p><p>Пустое тело ответа считается ошибкой. JSON <code>[]</code> содержит тело и допускается для списков. Сеть проверяется в пределах выполненных действий; фоновые запросы после завершения теста не входят в результат.</p><a href="report/index.html">Подробности Playwright: шаги, запросы и трассировки</a></header>${this.errors.map(e=>`<pre>${esc(e)}</pre>`).join('')}${cards}</html>`;
    fs.writeFileSync(path.join(this.runDir, 'summary.html'), html);
    const md = [`# Проверка мониторинга СПАС`, `${date} (Омск). ${summary}`, `Итог: ${names[result.status] || result.status}.`, '', ...this.rows.flatMap(row=>[
      `## ${names[row.status]} — ${row.title}`, `Группа: ${row.group}.`,
      ...row.annotations.filter(a=>a.type==='Ожидаемый результат').map(a=>`Ожидалось: ${a.description}`),
      ...(row.status === 'passed' ? [] : row.annotations.filter(a=>a.type==='Пояснение ошибки').map(a=>`Что означает ошибка: ${a.description}`)),
      ...row.steps.map((s,i)=>`${i+1}. ${s.title}${s.error ? ' — ошибка' : ''}`),
      ...row.screenshots.map(s=>`\n![${s.name}](${s.path})\n`),
      ...row.errors.map(e=>`\n\`\`\`text\n${e.slice(0,2000)}\n\`\`\`\n`), '',
    ])].join('\n');
    fs.writeFileSync(path.join(this.runDir, 'summary.md'), md);
    fs.writeFileSync(path.join(this.runDir, 'summary.json'), JSON.stringify({ status: result.status, started: this.started.toISOString(), baseURL: this.baseURL, counts, tests: this.rows }, null, 2));
  }
}
module.exports = ReadableReporter;
