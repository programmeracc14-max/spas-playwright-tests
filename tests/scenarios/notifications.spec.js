const { test, expect, description } = require('../../support/fixtures');

// В этой группе изменяются только ответы тестовой имитации API, а не код приложения.
test.describe('Открытая карточка', () => {
  test.use({ scenario: 'opened' });
  test('S02 Открытие автоматически переводит «Открыто» в «В работе»', async ({ monitoring: m, audit, step }) => {
    description('У пользователя текущего стенда есть права ЦУП. При открытии синтетической карточки Opened отправляется перевод в InProgress с комментарием «Взято в работу», и интерфейс показывает новый статус.');
    await step('Открыть мониторинг с карточкой в статусе «Открыто»', () => m.open());
    await step('Нажать карточку №9101 и дождаться автоматического перехода', async () => {
      await m.openCard(9101);
      await m.expectCurrentStatus('В работе');
    });
    await step('Проверить отправленный статус и автоматический комментарий', async () => {
      const request = audit.findApi('/Incidents/update/card');
      expect(request?.status).toBe(200);
      expect(JSON.parse(request.requestBody)).toMatchObject({ incidentId: 9101, status: 'InProgress', statusId: 4, comment: 'Взято в работу' });
      await m.closeCard(); await m.openCard(9101); await m.expectCurrentStatus('В работе');
    });
  });
});

test.describe('Карточка в работе', () => {
  test.use({ scenario: 'writable' });
  test('S03 Обычный комментарий виден в истории без смены статуса', async ({ monitoring: m, audit, step }) => {
    const comment = 'Playwright: оборудование осмотрено, наблюдение продолжается';
    description('Комментарий отправлен без смены статуса и прочитан при повторном открытии карточки. Хранение данных в этом сценарии имитирует тест.');
    await step('Открыть карточку и добавить комментарий', async () => {
      await m.open(); await m.openCard(9101);
      await m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true }).click();
      await m.editableComment.fill(comment);
      await m.dialog.getByRole('button', { name: 'Сохранить комментарий', exact: true }).click();
      await expect(m.editableComment).toHaveCount(0);
    });
    await step('Повторно открыть карточку и проверить историю и статус', async () => {
      await m.closeCard(); await m.openCard(9101); await m.expectCurrentStatus('В работе');
      await expect.poll(() => m.dialog.locator('textarea[placeholder="Ваш комментарий"][disabled]').evaluateAll(nodes=>nodes.map(n=>n.value))).toContain(comment);
      expect(audit.findApi('/Incidents/update/card')).toBeUndefined();
      expect(audit.findApi('/IncidentStatusComments')?.json?.comment).toBe(comment);
    });
  });

  test('S04 Переход «В работе» → «Подтверждено» передаёт комментарий', async ({ monitoring: m, audit, step }) => {
    const comment = 'Playwright: аномалия подтверждена специалистом';
    description('После выбора нового статуса и заполнения комментария интерфейс показывает «Подтверждено»; отправлены правильные incidentId, statusId и comment.');
    await step('Открыть карточку и выбрать «Подтверждено»', async () => { await m.open(); await m.openCard(9101); await m.chooseStatus('Подтверждено'); });
    await step('Ввести комментарий и сохранить изменения', async () => {
      await m.editableComment.fill(comment); await m.saveStatus.click(); await m.expectCurrentStatus('Подтверждено');
    });
    await step('Проверить данные запроса и повторное открытие', async () => {
      expect(JSON.parse(audit.findApi('/Incidents/update/card').requestBody)).toMatchObject({ incidentId: 9101, status: 'Approved', statusId: 2, comment });
      await m.closeCard(); await m.openCard(9101); await m.expectCurrentStatus('Подтверждено');
    });
  });
});

test.describe('Закрытие подтверждённой карточки', () => {
  test.use({ scenario: 'approved' });

  async function prepare(m) { await m.open(); await m.openCard(9101); await m.chooseStatus('Закрыто'); }
  async function selectReason(m) {
    await m.dialog.locator('.Select').filter({ hasText: 'Причина срабатывания модели' }).locator('.Select-Control').click();
    await m.page.getByRole('option', { name: 'Ложное оповещение', exact: true }).click();
  }

  test('S05 Для закрытия недостаточно одного комментария — нужна причина', async ({ monitoring: m, step }) => {
    description('Пустые поля блокируют сохранение. Комментарий без причины также не разрешает закрыть карточку.');
    await step('Выбрать перевод в «Закрыто»', () => prepare(m));
    await step('Проверить форму без полей и с одним комментарием', async () => {
      await expect(m.saveStatus).toBeDisabled();
      await m.editableComment.fill('Playwright: проверено');
      await expect(m.saveStatus).toBeDisabled();
    });
  });

  test('S06 Для закрытия недостаточно одной причины — нужен комментарий', async ({ monitoring: m, step }) => {
    description('Выбор причины без комментария не разрешает сохранить статус «Закрыто».');
    await step('Выбрать закрытие карточки и причину срабатывания', async () => { await prepare(m); await selectReason(m); });
    await step('Проверить обязательность комментария', async () => { await expect(m.saveStatus).toBeDisabled(); });
  });

  test('S07 Закрытие с причиной и комментарием обновляет карточку', async ({ monitoring: m, audit, step }) => {
    const comment = 'Playwright: оповещение проверено и закрыто';
    description('После заполнения причины и комментария карточка становится «Закрыто»; запрос содержит оба поля. Повторное открытие сохраняет статус и причину, действия редактирования отсутствуют.');
    await step('Заполнить причину и комментарий закрытия', async () => { await prepare(m); await selectReason(m); await m.editableComment.fill(comment); await expect(m.saveStatus).toBeEnabled(); });
    await step('Сохранить закрытие', async () => { await m.saveStatus.click(); await m.expectCurrentStatus('Закрыто'); });
    await step('Сверить запрос и состояние после повторного открытия', async () => {
      expect(JSON.parse(audit.findApi('/Incidents/update/card').requestBody)).toMatchObject({ incidentId: 9101, status: 'Closed', statusId: 3, reasonId: 1, reason: 'Ложное оповещение', comment });
      await m.closeCard(); await m.openCard(9101); await m.expectCurrentStatus('Закрыто');
      await expect(m.dialog.getByText('Ложное оповещение', { exact: true })).toBeVisible();
      await expect(m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true })).toHaveCount(0);
    });
  });
});

test.describe('Ошибка сервиса сохранения', () => {
  test.use({ scenario: 'save-error' });
  test('S08 При ошибке сохранения показано сообщение; исходный статус не меняется', async ({ monitoring: m, step }) => {
    description('Имитация API возвращает 500. Экран сообщает об ошибке, предлагает вернуться к карточке и не показывает неподтверждённое изменение статуса.');
    await step('Подготовить изменение статуса', async () => { await m.open(); await m.openCard(9101); await m.chooseStatus('Подтверждено'); await m.editableComment.fill('Playwright: тест ошибки сохранения'); });
    await step('Сохранить и проверить сообщение об ошибке', async () => {
      await m.saveStatus.click();
      await expect(m.dialog.getByText('Произошла ошибка', { exact: true })).toBeVisible();
    });
    await step('Вернуться к карточке и проверить исходный статус', async () => {
      await m.dialog.getByRole('button', { name: 'Вернуться обратно к выбранной карточке', exact: true }).click();
      await m.expectCurrentStatus('В работе');
    });
  });
});
