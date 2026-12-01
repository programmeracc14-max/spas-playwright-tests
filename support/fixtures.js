const { test: base, expect } = require('playwright/test');
const { NetworkAudit } = require('./network-audit');
const { MonitoringPage } = require('../pages/monitoring.page');
const { installScenario } = require('./scenario');

const test = base.extend({
  scenario: ['none', { option: true }],
  audit: async ({ page }, use, testInfo) => {
    const audit = new NetworkAudit(page);
    await use(audit);
    if (!page.isClosed()) await audit.attach(testInfo);
  },
  monitoring: async ({ page, audit, scenario }, use, testInfo) => {
    if (scenario !== 'none') {
      testInfo.annotations.push({ type: 'Данные', description: `Управляемый UI-сценарий: ${scenario}; сохранение отвечает тестовая имитация сервиса.` });
      await installScenario(page, scenario, audit);
    } else {
      testInfo.annotations.push({ type: 'Данные', description: 'Исходный стенд, без подмены запросов и ответов.' });
    }
    await use(new MonitoringPage(page, audit));
    if (scenario !== 'none' && !page.isClosed()) {
      const state = await page.evaluate(() => ({ exchanges: window.__spasScenario?.exchanges || [], errors: window.__spasScenario?.errors || [] }));
      await testInfo.attach('Обмен с тестовой имитацией сервиса', { body: JSON.stringify(state, null, 2), contentType: 'application/json' });
      expect(state.errors, 'Ошибки самой тестовой имитации API').toEqual([]);
    }
  },
  step: async ({ page }, use, testInfo) => {
    let number = 0;
    await use(async (title, action) => test.step(title, async () => {
      try { return await action(); }
      finally {
        if (!page.isClosed()) {
          const index = String(++number).padStart(2, '0');
          const screenshotPath = testInfo.outputPath(`step-${index}.png`);
          const image = await page.screenshot({ path: screenshotPath, animations: 'disabled' }).catch(() => null);
          if (image) await testInfo.attach(`${index} — ${title}`, { path: screenshotPath, contentType: 'image/png' });
        }
      }
    }));
  },
});

function description(text, failureHint) {
  test.info().annotations.push({ type: 'Ожидаемый результат', description: text });
  if (failureHint) test.info().annotations.push({ type: 'Пояснение ошибки', description: failureHint });
}
module.exports = { test, expect, description };
