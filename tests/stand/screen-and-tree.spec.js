const { test, expect, description } = require('../../support/fixtures');
const { OBJECTS } = require('../../pages/monitoring.page');

test('M01 @smoke Мониторинг открывается; API возвращают 200, файлы — успешные 2xx', async ({ monitoring: m, page, audit, step }) => {
  description('Видны основные виджеты; обязательные API действительно вызваны и отвечают 200; файлы отвечают 2xx, включая штатную частичную загрузку аудио 206. Нет сетевых сбоев и необработанных ошибок JavaScript.');
  await step('Открыть стартовую страницу и перейти в «Мониторинг»', () => m.open());
  await step('Проверить виджеты и ответы сервера', async () => {
    for (const title of ['Оповещения', 'Факторный анализ', 'Динамика изменения показателей', 'Модели с высоким риском', 'Статистика по моделям']) {
      await expect(page.getByText(title, { exact: true })).toBeVisible();
    }
    await audit.drain();
    for (const endpoint of ['/AccessInfo/AccessList', '/Objects', '/Monitoring/highRisk', '/Monitoring/operational', '/Monitoring/statuses', '/Incidents/cards/pagination']) {
      expect(audit.findApi(endpoint), `Не был выполнен обязательный запрос ${endpoint}`).toBeTruthy();
    }
    expect(audit.entries.length).toBeGreaterThan(10);
    expect(audit.entries.filter(r => {
      const isApi = /^\/(webapi|auth|metrics)(\/|$)/.test(new URL(r.url).pathname);
      return r.error || (isApi ? r.status !== 200 : r.status < 200 || r.status >= 300 || r.status === null);
    }), 'Ошибочные HTTP-запросы').toEqual([]);
    expect(audit.errors, 'Необработанные ошибки JavaScript').toEqual([]);
  });
});

test('M02 Все HTTP-ответы при открытии содержат непустое тело', async ({ monitoring: m, audit, step }) => {
  description('Ответ каждого HTTP-запроса содержит хотя бы один байт. Пустой JSON-массив [] разрешён; полностью пустое тело — ошибка.', 'Среди ответов найдены пустые тела или тела, которые не удалось прочитать. Адреса и размеры перечислены в технических подробностях; полная таблица запросов есть в отчёте Playwright. На исходном стенде пустой ответ возвращает настройка s@BoundariesTagsInfo.');
  await step('Открыть мониторинг и собрать ответы', () => m.open());
  await step('Найти ответы с пустым телом или ошибкой чтения', async () => {
    await audit.drain();
    expect(audit.entries.filter(r => !r.bytes || r.error).map(r => ({ method: r.method, url: r.url, status: r.status, bytes: r.bytes, error: r.error })), 'Ответы без содержимого').toEqual([]);
  });
});

test('M03 @smoke Дерево раскрывает завод → производство → установку → оборудование', async ({ monitoring: m, page, step }) => {
  description('Каждый уровень дерева раскрывается при наведении, оборудование доступно для выбора. Наведение само по себе не меняет выбранный объект.');
  await step('Открыть мониторинг и дерево объектов', async () => { await m.open(); await m.openTree(); });
  for (const name of ['Завод', 'Производство', 'Установка']) {
    await step(`Навести указатель на «${name}»`, async () => {
      await page.getByRole('menuitemcheckbox', { name: new RegExp(`^${name}( right)?$`) }).hover();
    });
  }
  await step('Проверить нижний уровень и отсутствие смены выбранного завода', async () => {
    await expect(page.getByRole('menuitemcheckbox', { name: 'Оборудование', exact: true })).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/monitoring/${OBJECTS.factory.id}$`));
  });
});

test('M04 @smoke Выбор установки раскрывает список оборудования', async ({ monitoring: m, page, step }) => {
  description('После выбора установки виджет факторного анализа показывает оборудование и приглашение выбрать его.');
  await step('Открыть мониторинг', () => m.open());
  await step('Выбрать установку в дереве', () => m.selectObject('plant'));
  await step('Проверить развёрнутый виджет', async () => {
    await expect(page.getByText('Выберите оборудование', { exact: true })).toBeVisible();
    await expect(page.locator('[data-analytics-id="factoranalysis-tabelement-button"]')).toContainText('Оборудование');
    await expect(page.getByText('ИТС', { exact: true })).toBeVisible();
  });
});

test('M05 @smoke Нижний уровень дерева выводит модели и поля таблицы', async ({ monitoring: m, page, audit, step }) => {
  description('Для выбранного оборудования отображаются модели из ответа factorAnalysis и предусмотренные экраном колонки. При пустых данных отдельно проверяется сценарий S01.');
  await step('Открыть мониторинг', () => m.open());
  await step('Выбрать оборудование — нижний уровень дерева', () => m.selectObject('equipment'));
  await step('Сверить список моделей с API и проверить колонки', async () => {
    await expect.poll(() => audit.findApi('/Monitoring/factorAnalysis')?.status).toBe(200);
    await audit.drain();
    const models = audit.findApi('/Monitoring/factorAnalysis')?.json?.data;
    expect(models, 'Данные моделей должны быть массивом').toBeInstanceOf(Array);
    test.info().annotations.push({ type: 'Наблюдение', description: `В ответе API моделей: ${models.length}.` });
    if (models.length === 0) {
      await expect(page.getByText('Нет данных', { exact: true })).toBeVisible();
    } else {
      await expect(page.getByText('Название модели', { exact: true })).toBeVisible();
      for (const model of models) await expect(page.getByText(model.shortDescription, { exact: true })).toBeVisible();
      for (const column of ['Тип', 'Статус', 'Вероятность срабатывания', 'Интегральная вероятность', 'Последняя дата расчета']) {
        await expect(page.getByText(column, { exact: true })).toBeAttached();
      }
    }
    expect(audit.findApi('/Monitoring/factorAnalysis').url).toContain(OBJECTS.equipment.id);
  });
});

test('M06 Возврат к заводу восстанавливает обзорный виджет', async ({ monitoring: m, page, step }) => {
  description('После просмотра моделей можно вернуться к заводу; вместо таблицы моделей появляется обзор производства и установок.');
  await step('Открыть таблицу моделей оборудования', async () => { await m.open(); await m.selectObject('equipment'); await expect(page.getByText('Модель 1', { exact: true })).toBeVisible(); });
  await step('Вернуться к заводу', () => m.selectObject('factory'));
  await step('Проверить обзор', async () => {
    await expect(page.getByText('Название модели', { exact: true })).toHaveCount(0);
    await expect(page.locator('[class*="ProdSelectorPart-module__plantItem"][title="Установка"]')).toBeVisible();
    await expect(page.getByText('Факторный анализ', { exact: true })).toBeVisible();
  });
});

test('M07 Обновление страницы сохраняет выбранное оборудование по URL', async ({ monitoring: m, page, step }) => {
  description('Прямая ссылка на оборудование после обновления открывает тот же объект и таблицу его моделей.');
  await step('Выбрать оборудование и дождаться таблицы', async () => { await m.open(); await m.selectObject('equipment'); await expect(page.getByText('Модель 1', { exact: true })).toBeVisible(); });
  await step('Обновить страницу', async () => { await page.reload(); await expect(page.getByText('Модель 1', { exact: true })).toBeVisible(); });
  await step('Проверить выбранный объект', async () => {
    await expect(page).toHaveURL(new RegExp(`/monitoring/${OBJECTS.equipment.id}$`));
    await expect(page.locator('.ant-select-selection-item')).toHaveAttribute('title', 'Завод / Производство / Установка / Оборудование');
  });
});
