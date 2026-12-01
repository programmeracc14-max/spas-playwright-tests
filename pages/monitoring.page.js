const { expect } = require('playwright/test');

const OBJECTS = {
  factory: { id: 'e0cc34a8-f4eb-4725-8cf8-cfe36ce5229c', path: ['Завод'] },
  production: { id: 'aef84606-7b85-4537-bb83-27d5394fec98', path: ['Завод', 'Производство'] },
  plant: { id: '95c7bbd4-5fb8-4b2b-a57e-66921566447c', path: ['Завод', 'Производство', 'Установка'] },
  equipment: { id: '32e487d7-02d2-4d5a-b490-b4a22614e1bb', path: ['Завод', 'Производство', 'Установка', 'Оборудование'] },
};

class MonitoringPage {
  constructor(page, audit) {
    this.page = page;
    this.audit = audit;
    // У Consta нет role=dialog. Используем внешний Modal и уже существующие analytics-атрибуты.
    this.dialog = page.locator('.Modal').filter({ has: page.getByText('Оповещения о срабатывании модели', { exact: true }) });
    this.viewer = this.dialog.locator('[class*="CardEventViewerPart-module__eventLayout"]');
    this.editableComment = this.dialog.locator('textarea[placeholder="Ваш комментарий"]:not([disabled])');
    this.saveStatus = this.dialog.getByRole('button', { name: 'Сохранить изменения', exact: true });
  }

  async open() {
    await this.page.goto('/starting-page');
    await this.page.getByText('Мониторинг', { exact: true }).click();
    await expect(this.page.getByText('Факторный анализ', { exact: true })).toBeVisible();
    // Дожидаемся последнего из обязательных виджетов, а не произвольной задержки.
    await expect.poll(() => this.audit.findApi('/Monitoring/highRisk')?.status).toBe(200);
    await expect.poll(() => this.audit.findApi('/Incidents/cards/pagination')?.status).toBe(200);
    await this.audit.drain();
  }

  async openTree() {
    // Input AntD перекрыт выбранным текстом: нажимаем видимую оболочку, без force.
    await this.page.locator('.ant-cascader .ant-select-selector').click();
    await expect(this.page.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');
  }

  async selectObject(level) {
    const object = OBJECTS[level];
    await this.openTree();
    for (const name of object.path.slice(0, -1)) {
      await this.page.getByRole('menuitemcheckbox', { name: new RegExp(`^${name}( right)?$`) }).hover();
    }
    await this.page.getByRole('menuitemcheckbox', { name: new RegExp(`^${object.path.at(-1)}( right)?$`) }).click();
    await this.page.keyboard.press('Escape');
    await expect(this.page).toHaveURL(new RegExp(`/monitoring/${object.id}$`));
  }

  async openCard(id = 2001) {
    await this.page.getByText(`№${id}`, { exact: true }).click();
    await expect(this.dialog).toBeVisible();
    await expect(this.viewer.getByText(`№${id}`, { exact: true })).toBeVisible();
    await expect(this.viewer.getByText('Текущий статус', { exact: true })).toBeVisible();
    await expect(this.dialog.getByRole('button', { name: 'Информация о модели', exact: true })).toBeVisible();
  }

  async closeCard() {
    await this.dialog.locator('[data-analytics-id="alertsmodal-close-button"]').click();
    await expect(this.dialog).toBeHidden();
  }

  async chooseStatus(label) {
    // Радиокнопка Consta скрыта стилями; пользователь нажимает её видимую подпись.
    await this.dialog.locator('label.ChoiceGroup-Label').filter({ has: this.page.getByRole('radio', { name: label, exact: true }) }).click();
    await expect(this.dialog.getByRole('radio', { name: label, exact: true })).toBeChecked();
    await expect(this.saveStatus).toBeVisible();
  }

  async filterCards(label) {
    await this.page.locator('[class*="MonitoringEventsPart-module__alertsBody"] .Select-Control').click();
    await this.page.getByRole('option', { name: label, exact: true }).click();
  }

  async expectCurrentStatus(label) {
    const status = this.viewer.locator('[class*="CardEventViewerPart-module__cardStatus"]');
    await expect(status).toContainText(label);
  }
}
module.exports = { MonitoringPage, OBJECTS };
