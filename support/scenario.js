// Это имитация сервиса ТОЛЬКО для группы scenarios. Фронтенд и его файлы не меняются.
// В stand этот код не устанавливается. Данные синтетические, схема взята из наблюдаемого API.
async function installScenario(page, mode, audit) {
  await page.exposeFunction('__recordSpasScenario', entry => audit.entries.push({ ...entry, synthetic: true }));
  await page.addInitScript(({ mode }) => {
    const nativeFetch = window.fetch.bind(window);
    const ids = { Opened: 1, Approved: 2, Closed: 3, InProgress: 4, Monitoring: 5 };
    const date = '2026-11-30T08:00:00.000Z';
    const history = ['Opened', 'InProgress', 'Approved', 'Monitoring', 'Closed'];
    function card(id, status) {
      const end = history.indexOf(status);
      return {
        id, eventId: String(id), key: `dsutp#model#calc#playwright${id}`,
        status, statusId: ids[status], algorithm: 'Vanilla_AE',
        objective: '32e487d7-02d2-4d5a-b490-b4a22614e1bb',
        shortDescription: `Тестовая модель Playwright ${id}`,
        description: 'Синтетическое оповещение для UI-теста',
        incidentTypeId: 2, incidentType: 'Card', incidentFileDtos: [],
        createdDate: date, modifiedDate: date,
        curProbPoint: { date, value: 42 },
        cardModelInfo: { description: 'Тестовая модель', alertDuration: '10m', recommendations: '-', threshold: 0.2 },
        incidentStatuses: history.slice(0, end + 1).map((name, i) => ({
          id: id * 10 + i, incidentId: id, status: name, statusId: ids[name],
          subjectId: 9001, subject: 'Playwright Tester', modifiedDate: date,
          ...(name === 'Closed' ? { reasonId: 1, reason: 'Ложное оповещение' } : {}),
        })),
      };
    }
    const initial = mode === 'opened' ? 'Opened' : mode === 'approved' ? 'Approved' : 'InProgress';
    const state = { cards: [card(9101, initial), card(9102, 'Closed')], comments: [], exchanges: [] };
    window.__spasScenario = state;
    window.fetch = async (input, init) => {
      try {
      const request = new Request(input, init);
      const url = new URL(request.url);
      const pathname = url.pathname;
      let payload;
      let result;
      let status = 200;
      const isCards = pathname.endsWith('/Incidents/cards/pagination');
      const isUpdate = pathname.endsWith('/Incidents/update/card');
      const isCommentsRead = pathname.includes('/IncidentStatusComments/withSubjects/byIncidentId/');
      const isCommentsWrite = pathname.endsWith('/IncidentStatusComments') && request.method === 'POST';
      const isEmptyModels = mode === 'empty-models' && pathname.endsWith('/Monitoring/factorAnalysis');
      if (!(isCards || isUpdate || isCommentsRead || isCommentsWrite || isEmptyModels)) return nativeFetch(input, init);
      if (request.method !== 'GET') payload = await request.clone().json();
      if (isCards) {
        const cards = state.cards.filter(item => payload.includes(item.status));
        result = { pageNumber: 1, pageSize: 20, totalRecords: cards.length, totalPages: 1, data: cards };
      } else if (isEmptyModels) {
        result = { pageNumber: 1, pageSize: 100, totalRecords: 0, totalPages: 0, data: [] };
      } else if (isCommentsRead) {
        result = state.comments;
      } else if (isCommentsWrite) {
        result = {
          id: 9200 + state.comments.length, comment: payload.comment,
          createdDate: date, modifiedDate: date, incidentStatusId: payload.incidentStatusId,
          subject: { id: payload.subjectId, name: 'Playwright Tester', roles: [] },
        };
        state.comments.push(result);
      } else if (mode === 'save-error') {
        status = 500;
        result = { message: 'Тестовая ошибка сохранения' };
      } else {
        const existing = state.cards.find(item => item.id === payload.incidentId);
        if (!existing) throw new Error('В тестовых данных не найдена карточка для обновления');
        const event = { ...payload, id: existing.id * 10 + existing.incidentStatuses.length, modifiedDate: date };
        existing.status = payload.status;
        existing.statusId = payload.statusId;
        existing.incidentStatuses.push(event);
        if (payload.comment) state.comments.push({
          id: 9200 + state.comments.length, comment: payload.comment,
          createdDate: date, modifiedDate: date, incidentStatusId: event.id,
          subject: { id: 9001, name: 'Playwright Tester', roles: [] },
        });
        result = structuredClone(existing);
      }
      const body = JSON.stringify(result);
      const entry = { method: request.method, url: url.href, status, bytes: new TextEncoder().encode(body).length, json: result, requestBody: payload === undefined ? null : JSON.stringify(payload) };
      state.exchanges.push(structuredClone(entry));
      await window.__recordSpasScenario(entry);
      return new Response(body, { status, headers: { 'Content-Type': 'application/json' } });
      } catch (error) {
        (state.errors ||= []).push(String(error));
        throw error;
      }
    };
  }, { mode });
}
module.exports = { installScenario };
