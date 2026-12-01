class NetworkAudit {
  constructor(page) {
    this.entries = [];
    this.pending = new Set();
    this.errors = [];
    page.on('pageerror', error => this.errors.push(error.message));
    page.on('requestfailed', request => {
      this.entries.push({ method: request.method(), url: request.url(), status: null, error: request.failure()?.errorText });
    });
    page.on('response', response => {
      if (!/^https?:/.test(response.url())) return;
      const task = this.capture(response);
      this.pending.add(task);
      task.finally(() => this.pending.delete(task));
    });
  }

  async capture(response) {
    const request = response.request();
    const entry = {
      method: request.method(), url: response.url(), status: response.status(),
      type: request.resourceType(), serviceWorker: response.fromServiceWorker(),
      requestBody: request.postData(),
    };
    this.entries.push(entry);
    try {
      const body = await response.body();
      entry.bytes = body.length;
      if (entry.url.includes('/webapi/')) {
        try { entry.json = JSON.parse(body.toString('utf8')); } catch { /* Пустое тело проверяется отдельным тестом. */ }
      }
    } catch (error) {
      entry.error = String(error);
    }
  }

  async drain() {
    while (this.pending.size) await Promise.all([...this.pending]);
  }

  findApi(suffix) {
    return this.entries.filter(e => new URL(e.url).pathname.endsWith(suffix)).at(-1);
  }

  async attach(testInfo) {
    await this.drain();
    const rows = this.entries.map(({ json, requestBody, ...entry }) => ({
      ...entry, requestBody,
      bodyKind: Array.isArray(json) ? `массив (${json.length})` : typeof json,
    }));
    await testInfo.attach('Запросы — адрес, код, размер ответа', { body: JSON.stringify(rows, null, 2), contentType: 'application/json' });
    await testInfo.attach('Ошибки JavaScript', { body: JSON.stringify(this.errors, null, 2), contentType: 'application/json' });
  }
}
module.exports = { NetworkAudit };
