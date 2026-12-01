const { test, expect, description } = require('../../support/fixtures');

test('M08 @smoke Фильтр «В работе» скрывает закрытые карточки; «Все» возвращает их', async ({ monitoring: m, page, step }) => {
  description('Фильтр оставляет только карточку №2001 в работе; возврат к «Все» восстанавливает №2000 и №2001.');
  await step('Открыть мониторинг', () => m.open());
  await step('Выбрать фильтр «В работе»', async () => {
    await m.filterCards('В работе');
    await expect(page.getByText('№2001', { exact: true })).toBeVisible();
    await expect(page.getByText('№2000', { exact: true })).toHaveCount(0);
  });
  await step('Вернуть фильтр «Все»', async () => {
    await m.filterCards('Все');
    await expect(page.getByText('№2000', { exact: true })).toBeVisible();
    await expect(page.getByText('№2001', { exact: true })).toBeVisible();
  });
});

test('M09 Фильтр «Закрыто» показывает только закрытую карточку', async ({ monitoring: m, page, step }) => {
  description('При выборе «Закрыто» видна №2000, карточка в работе №2001 отсутствует.');
  await step('Открыть мониторинг', () => m.open());
  await step('Отфильтровать закрытые оповещения', async () => { await m.filterCards('Закрыто'); await expect(page.getByText('№2000', { exact: true })).toBeVisible(); await expect(page.getByText('№2001', { exact: true })).toHaveCount(0); });
});

test('M10 @smoke Карточка открывается с нужным номером и закрывается через Esc', async ({ monitoring: m, page, step }) => {
  description('Открывается карточка №2001 в работе. Esc закрывает окно; повторное открытие доступно.');
  await step('Открыть мониторинг и карточку №2001', async () => { await m.open(); await m.openCard(); await m.expectCurrentStatus('В работе'); });
  await step('Закрыть окно клавишей Esc', async () => { await page.keyboard.press('Escape'); await expect(m.dialog).toBeHidden(); await expect(page).not.toHaveURL(/cards-list/); });
  await step('Повторно открыть карточку', () => m.openCard());
});

test('M11 Пустой обычный комментарий не отправляется', async ({ monitoring: m, audit, step }) => {
  description('Нажатие «Сохранить комментарий» без текста не создаёт запрос и оставляет редактор открытым.');
  await step('Открыть редактор комментария', async () => { await m.open(); await m.openCard(); await m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true }).click(); });
  await step('Попытаться сохранить пустой комментарий', async () => {
    await m.dialog.getByRole('button', { name: 'Сохранить комментарий', exact: true }).click();
    await expect(m.editableComment).toBeVisible();
    expect(audit.entries.filter(r=>r.method==='POST' && new URL(r.url).pathname.endsWith('/IncidentStatusComments'))).toEqual([]);
  });
});

test('M12 Добавленный комментарий сохраняется и виден при повторном открытии', async ({ monitoring: m, page, step }) => {
  const comment = 'Проверка Playwright: осмотр выполнен';
  description('POST создания комментария возвращает 200 и введённый текст; после повторного открытия карточки комментарий читается в истории без смены статуса.', 'Комментарий должен сохраниться и снова появиться в истории. На исходном стенде создание отвечает успешно, но последующее чтение возвращает прежний список: введённого текста в нём нет.');
  await step('Открыть карточку и написать комментарий', async () => {
    await m.open(); await m.openCard();
    await m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true }).click();
    await m.editableComment.fill(comment);
  });
  await step('Сохранить обычный комментарий без смены статуса', async () => {
    const responsePromise = page.waitForResponse(r=>r.url().endsWith('/IncidentStatusComments') && r.request().method()==='POST');
    await m.dialog.getByRole('button', { name: 'Сохранить комментарий', exact: true }).click();
    const response = await responsePromise;
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ comment });
    await m.expectCurrentStatus('В работе');
  });
  await step('Закрыть и повторно открыть карточку; найти сохранённый текст', async () => {
    await m.closeCard(); await m.openCard();
    await expect.poll(() => m.dialog.locator('textarea[placeholder="Ваш комментарий"][disabled]').evaluateAll(nodes=>nodes.map(n=>n.value)), {message:'Сохранённый комментарий должен отображаться в истории'}).toContain(comment);
  });
});

test('M13 Отмена комментария не сохраняет введённый текст', async ({ monitoring: m, audit, step }) => {
  description('После отмены новый комментарий не отправлен на сервер и не добавлен в историю.');
  await step('Ввести комментарий и нажать «Отменить»', async () => {
    await m.open(); await m.openCard();
    await m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true }).click();
    await m.editableComment.fill('Этот комментарий отменён');
    await m.dialog.getByRole('button', { name: 'Отменить', exact: true }).click();
  });
  await step('Проверить отсутствие отправки и записи в истории', async () => {
    await expect(m.editableComment).toHaveCount(0);
    expect(audit.entries.filter(r=>r.method==='POST' && new URL(r.url).pathname.endsWith('/IncidentStatusComments'))).toEqual([]);
    expect(await m.dialog.locator('textarea[disabled]').evaluateAll(nodes=>nodes.map(n=>n.value))).not.toContain('Этот комментарий отменён');
  });
});

test('M14 Перевод в «Подтверждено» требует комментарий', async ({ monitoring: m, step }) => {
  description('Кнопка сохранения статуса недоступна без комментария и становится доступна после ввода текста.');
  await step('Выбрать следующий статус «Подтверждено»', async () => { await m.open(); await m.openCard(); await m.chooseStatus('Подтверждено'); });
  await step('Проверить обязательность комментария', async () => {
    await expect(m.saveStatus).toBeDisabled();
    await m.editableComment.fill('Проверено дежурным специалистом');
    await expect(m.saveStatus).toBeEnabled();
  });
});

test('M15 Изменение статуса с комментарием сохраняется на исходном стенде', async ({ monitoring: m, page, step }) => {
  description('Запрос PUT смены статуса возвращает 200, карточка становится «Подтверждено». При отсутствующем обработчике тест должен сообщить ошибку, а не скрыть её.', 'Сохранение нового статуса не завершилось ожидаемым результатом. На исходном стенде запрос получает 501: в моках отсутствует обработчик изменения карточки. Это ограничение текущего стенда, а не вывод о работе промышленного сервера.');
  await step('Подготовить перевод карточки в «Подтверждено»', async () => {
    await m.open(); await m.openCard(); await m.chooseStatus('Подтверждено');
    await m.editableComment.fill('Проверка Playwright: аномалия подтверждена');
    await expect(m.saveStatus).toBeEnabled();
  });
  await step('Сохранить и проверить HTTP-ответ и новый статус', async () => {
    const promise = page.waitForResponse(r=>r.url().endsWith('/Incidents/update/card') && r.request().method()==='PUT');
    await m.saveStatus.click();
    const response = await promise;
    expect(response.status(), `Не удалось сохранить статус: ${await response.text()}`).toBe(200);
    await m.expectCurrentStatus('Подтверждено');
  });
});

test('M16 Закрытая карточка показывает причину и не предлагает редактирование', async ({ monitoring: m, step }) => {
  description('Карточка №2000 имеет статус «Закрыто», отображает причину срабатывания и не предлагает добавление комментария или следующий статус.');
  await step('Открыть закрытую карточку №2000', async () => { await m.open(); await m.openCard(2000); await m.expectCurrentStatus('Закрыто'); });
  await step('Проверить причину и отсутствие действий редактирования', async () => {
    await expect(m.dialog.getByText('Изменение технологического процесса', { exact: true })).toBeVisible();
    await expect(m.dialog.getByRole('button', { name: 'Добавить комментарий', exact: true })).toHaveCount(0);
    await expect(m.dialog.locator('[data-analytics-id="alertsmodal-nextstep-button"]')).toHaveCount(0);
  });
});
