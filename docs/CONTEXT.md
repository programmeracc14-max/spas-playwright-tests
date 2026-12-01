# Контекст для продолжения работы над мониторингом СПАС

Этот файл описывает изученную копию и принятые решения. Перед продолжением прочитать его, README и KNOWN-ISSUES, затем проверить только изменившиеся участки. Не считать зафиксированное поведение доказательством работы другой версии сайта.

## Запрос и решения пользователя

- Работа ведётся поэтапно; первый экран — «Мониторинг». Текущий интерфейс считается эталоном поведения и внешнего вида.
- Нужны открытие экрана, сеть, иерархия объектов, модели, комментарии, статусы, причина при закрытии и автопереход открытой карточки в работу.
- Списки моделей могут быть пустыми.
- Пользователь разрешил отдельные тестовые данные для отсутствующих состояний. Исходный прогон не подменять.
- Согласовано правило: API строго `200`, файлы успешные `2xx`, включая `206` для аудио.
- Для читателя без опыта тестирования нужны русские действия, ожидаемый результат и скриншоты.
- Разрешён новый публичный GitHub-репозиторий `programmeracc14-max/spas-playwright-tests`.
- Пользователь изучает автоматизацию: предпочтителен готовый пример с кратким объяснением, понятное разделение файлов и умеренные комментарии.

## Стенд и запуск

- Фронтенд: `D:\Programs\Codex\spas\frontend-dev\frontend-dev`.
- Инструкция стенда: `D:\Programs\Codex\spas\SPAS-mock-setup.md`.
- Сервер: `node scripts/start-mock.cjs`, host `127.0.0.1`, port `3000`.
- Старт: `/starting-page`; мониторинг: `/monitoring/<objectId>`; окно карточки: `/monitoring/<objectId>/cards-list/<cardId>`.
- Моки включены в `public/assets/env.js`; MSW стартует перед приложением в `src/index.tsx`. Поэтому Playwright настроен с `serviceWorkers: 'allow'`.
- Node.js в текущей среде: `%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe`.
- Playwright 1.62.1; пакет `playwright` предоставляет runner через `playwright/test`. Это намеренный выбор: можно использовать уже установленный в среде Codex пакет без новой установки. `scripts/run.cjs` сначала ищет локальную зависимость, затем среду Codex.
- Браузер текущего прогона: Edge, headless, viewport 1920×1080, ru-RU, Asia/Omsk. Браузерные данные изолированы на каждый тест.
- Фронтенд, его моки и настройки в этой задаче не исправлялись.

## Структура экрана и локаторы

1. Сверху слева дерево Ant Design Cascader: «Завод» → «Производство» → «Установка» → «Оборудование». Раскрывается при наведении. Роли элементов — `menuitemcheckbox`, а не `menuitem`; у родителей доступное имя имеет суффикс `right`.
2. Input с ролью combobox перекрыт выбранным текстом. Для открытия использовать `.ant-cascader .ant-select-selector`, без `force`.
3. До выбора установки — обзор `ProdSelectorPart`. После выбора — `FactorAnalysisPart` со списком оборудования и правой таблицей моделей.
4. Нижний объект — `idObjectType: 5`; его модели приходят из `/api/Monitoring/factorAnalysis`.
5. «Оповещения» — карточки и фильтр Consta Select. Выбранный Select не имеет ожидаемого input-placeholder; использовать `.Select-Control` внутри виджета.
6. Окно Consta Modal не имеет `role=dialog`. Page Object находит `.Modal` с заголовком «Оповещения о срабатывании модели», а правую часть — по CSS-модулю `eventLayout`.
7. Consta ChoiceGroup скрывает input radio и перехватывает указатель на label. Нажимать `label.ChoiceGroup-Label`, содержащий нужный radio, затем проверять `toBeChecked()`.
8. Consta TextField создаёт дополнительные textarea для измерений. Поле редактирования: `textarea[placeholder="Ваш комментарий"]:not([disabled])`; не использовать общий селектор `textarea`.
9. В готовом экране уже есть `data-analytics-id`: `alertsmodal-close-button`, `alertsmodal-save-button`, `factoranalysis-tabelement-button`. Использовать их, где они подходят. Полные CSS-хеши не фиксировать.

## Данные текущих штатных моков

| Уровень | ID |
|---|---|
| Завод | `e0cc34a8-f4eb-4725-8cf8-cfe36ce5229c` |
| Производство | `aef84606-7b85-4537-bb83-27d5394fec98` |
| Установка | `95c7bbd4-5fb8-4b2b-a57e-66921566447c` |
| Оборудование | `32e487d7-02d2-4d5a-b490-b4a22614e1bb` |

В `cards.json` есть №2001 `InProgress` и №2000 `Closed`; карточек `Opened` нет. У оборудования при исследовании пять моделей «Модель 1»…«Модель 5». M05 сверяет отображаемый список с реальным ответом и допускает пустой массив, S01 гарантированно задаёт пустой ответ.

## Статусы и API

| Имя API | Подпись UI | statusId |
|---|---|---|
| Opened | Открыто | 1 |
| InProgress | В работе | 4 |
| Approved | Подтверждено | 2 |
| Monitoring | Мониторинг | 5 |
| Closed | Закрыто | 3 |

- Текущий тестовый пользователь имеет права ЦУП/УН. Схема переходов приходит в `UIData/s@IncidentsEventsScheme`, права — `AccessInfo/AccessList`.
- Текущий сценарий: InProgress → Approved, затем Approved → Monitoring/Closed. Закрытие не предлагается сразу из InProgress.
- Переход требует комментарий; Closed дополнительно требует причину.
- Автопереход Opened → InProgress в коде выполняется для прав, содержащих `ZUP`; комментарий «Взято в работу».
- Получение списка: POST `/webapi/dsutp-modeling-webapi/api/Incidents/cards/pagination`; тело — массив статусов, objective/pageNumber/pageSize — query-параметры.
- Обновление: PUT `/webapi/dsutp-modeling-webapi/api/Incidents/update/card`; тело содержит incidentId/status/statusId/comment, при закрытии reason/reasonId.
- Отдельный комментарий: POST `/webapi/dsutp-event-collector-service/api/IncidentStatusComments`; тело comment/subjectId/incidentStatusId.
- Чтение комментариев: GET `/webapi/dsutp-event-collector-service/api/IncidentStatusComments/withSubjects/byIncidentId/<id>`; ответ — массив. Фронтенд группирует его по incidentStatusId.
- Сохранять значит проверить запрос и повторное отображение, а не только нажатие кнопки или тост.

## Где искать реализацию в src фронтенда

- `modules/monitoring-module/pages/FactoryPage/FactoryPage.tsx` — загрузка и переключение виджетов.
- `core/parts/SelectObjectPart/SelectObjectPart.tsx` и `shared/components/SearchObject/SearchObject.tsx` — дерево.
- `modules/monitoring-module/parts/ProdSelectorPart/ProdSelectorPart.tsx` — обзор установок.
- `modules/monitoring-module/parts/FactorAnalysisPart/FactorAnalysisPart.tsx` — оборудование и модели.
- `modules/monitoring-module/parts/MonitoringEventsPart/MonitoringEventsPart.tsx` — окно оповещений.
- `modules/monitoring-module/parts/CardEventViewerPart/CardEventViewerPart.tsx` — переходы, автопереход, обязательность полей, сохранение и обработка ошибки.
- `modules/monitoring-module/parts/IncidentEventPart/IncidentEventCard.tsx` — поля статуса и причины.
- `modules/monitoring-module/parts/IncidentEventPart/CreateIncidentEventStatusComment/CreateIncidentEventStatusComment.tsx` — простой комментарий.
- `mocs/handlers/{monitoring,incidents,ui-data,auth}-handlers.js` и `mocs/data/json/{objects,cards,factor-analysis,ui-data,incident-comments}.json` — штатные данные и обработчики.

## Как устроены тесты

- `stand`: M01–M16, без перехвата. Известные несоответствия M02/M12/M15 должны оставаться видимыми до исправления стенда; не использовать `test.fail`, `skip`, исключения URL или подмену ответа ради зелёного результата.
- `scenarios`: S01–S08. Только выбранные fetch-вызовы обслуживает `support/scenario.js`, остальные проходят в MSW. Синтетические карточки №9101/9102; состояние живёт в странице и сбрасывается при новой навигации. Это не доказательство серверного хранения и не UI-тест после перезагрузки.
- `window.__spasScenario` — собственное состояние тестовой имитации, не внутреннее состояние приложения. Используется для диагностики и журнала обмена. Сам UI управляется обычными кликами, вводом и проверками DOM.
- Свежий каталог `artifacts/<timestamp>-<pid>` на каждый запуск сохраняет прошлые результаты. `latest.json` меняется только при созданном отчёте.
- `step` добавляет `test.step` на русском и PNG после действия, даже если проверка внутри шага упала. Скриншоты прикрепляются по пути, чтобы их видел и обычный HTML-отчёт, и собственный reporter.
- Собственный reporter дополнительно копирует PNG в короткие пути `screenshots/01-01.png`: Edge при открытии через `file:` не находил картинки по исходным длинным путям Windows, хотя файлы существовали. Проверять отчёт в браузере, а не только наличие файлов.
- `network-audit.js` слушает события страницы и помечает synthetic-вызовы отдельно. В отчёт прикрепляется таблица с URL, методом, статусом, размером тела и признаком MSW/имитации.
- Задержек `waitForTimeout`, отключения service workers и автоматических retries нет. Применяются ожидания состояния DOM/API.
- Тесты не покрывают промышленную авторизацию, все роли, мобильную вёрстку, работу графиков математически, вложения, массовое закрытие и попиксельную визуальную регрессию. Следующие идеи — KNOWN-ISSUES.md.

## Повторная проверка

Для VS Code добавлены `spas-playwright-tests.code-workspace`, `.vscode/tasks.json`, `.vscode/launch.json`, `.vscode/extensions.json` и инструкция VSCODE.md. Tasks используют тот же `.cmd`-запускатель, F5 — `scripts/run.cjs` с подключением к дочерним процессам. Параметр `--current-file <путь>` проверяет, что открыт существующий `tests/**/*.spec.js`, нормализует разделители Windows и экранирует путь для фильтра Playwright. В Windows профили отладки по умолчанию используют Node.js из среды Codex; есть отдельный профиль Node.js из PATH. Новые задачи/F5 сохраняют отчёты через общий runner; панель Testing расширения управляет своим запуском отдельно.

Последний полный прогон 1 декабря 2026 года: 24 теста, 21 пройден, 3 не пройдены (M02/M12/M15), пропущенных нет. Группа `stand`: 13/16; `scenarios`: 8/8. Детали — RESULTS.md. Использовалась локальная официальная зависимость Playwright 1.62.1; точные версии и integrity закреплены в `pnpm-lock.yaml`.

```powershell
.\scripts\launch.cmd scripts\run.cjs
.\scripts\launch.cmd scripts\run.cjs --project=stand --grep='@smoke'
.\scripts\launch.cmd scripts\run.cjs report
```

После изменения тестов сначала прогнать затронутые сценарии. Перед выдачей итогового результата выполнить полный прогон и проверить, что картинки отчёта открываются, у каждого теста есть шаги и что непройденные тесты связаны с подтверждёнными несоответствиями, а не с локаторами.
