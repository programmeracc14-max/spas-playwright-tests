const { test, expect, description } = require('../../support/fixtures');
test.use({ scenario: 'empty-models' });

test('S01 Пустой список моделей показывает «Нет данных» и сохраняет остальные виджеты', async ({ monitoring: m, page, audit, step }) => {
  description('Если factorAnalysis возвращает data: [], экран сообщает «Нет данных», не оставляет старые модели и сохраняет виджеты оповещений и статистики.');
  await step('Открыть мониторинг с пустым ответом списка моделей', () => m.open());
  await step('Выбрать оборудование', () => m.selectObject('equipment'));
  await step('Проверить пустое состояние и работоспособность экрана', async () => {
    await expect(page.getByText('Нет данных', { exact: true })).toBeVisible();
    await expect(page.getByText('Название модели', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Оповещения', { exact: true })).toBeVisible();
    await expect(page.getByText('Статистика по моделям', { exact: true })).toBeVisible();
    expect(audit.findApi('/Monitoring/factorAnalysis')?.json?.data).toEqual([]);
    expect(audit.errors).toEqual([]);
  });
});
