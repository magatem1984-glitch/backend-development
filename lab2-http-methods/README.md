# Лабораторная работа № 2

## HTTP-методы и операции CRUD

**Выполнил** — Темирханов Магомед Закриевич  
**Группа** — ПИЖ-б-о-25-1  
**Вариант** — 3, продвинутый уровень  
**Среда** — Node.js и Express

## 1. Цель работы

Сделать API товаров с созданием, чтением, обновлением и удалением записей. Проверить статусы HTTP и валидацию тела запроса.

## 2. Краткая теория

В REST API ресурс находится по адресу, а метод определяет действие. `GET` читает, `POST` добавляет, `PUT` полностью заменяет данные, `PATCH` обновляет часть полей, `DELETE` удаляет.

Express преобразует JSON-тело запроса в объект. Перед записью сервер проверяет обязательные поля и типы значений. Товары хранятся в массиве, поэтому при новом запуске восстанавливаются начальные данные.

## 3. Практический пример

В примере три начальные записи с полями `name`, `price`, `quantity`. Проверены список, чтение одной записи, создание, замена и удаление. После удаления запрос к `/items/3` даёт 404.

Выполнить из корня архива после `npm ci`.

```bash
npm run lab2 -- --example
```

Сервер по умолчанию слушает `http://127.0.0.1:3000`. Для запуска другой работы на том же порту сначала завершить текущую через Ctrl+C. В протоколах проверки использовался свободный локальный порт.

**Выполнение практического примера** · [Текстовый вывод](results/example.txt)

![Рисунок 1 — Выполнение практического примера, снимок 1](results/example-01.png)

**Рисунок 1 — Выполнение практического примера, снимок 1**

**Результат запуска примера в Newman** · [Текстовый вывод](results/newman-example.txt)

![Рисунок 2 — Выполнение практического примера, снимок 2](results/newman-example-01.png)

**Рисунок 2 — Выполнение практического примера, снимок 2**

## 4. Выполнение индивидуального задания

Для варианта 3 продвинутого уровня требовалось:

1. Реализовать API товаров с полями `id`, `name`, `price`, `category` и `stock`.
2. Добавить чтение списка и отдельного товара, создание, полную замену, частичное обновление и удаление.
3. Поддержать поиск по названию, сортировку и выдачу по страницам.
4. Реализовать создание группы товаров и удаление всей коллекции.
5. Вывести среднюю цену и список товаров той же категории.
6. Проверять ID, параметры списка и тела запросов. Логировать запросы в `access.log` и возвращать JSON при ошибках.

### 4.1. Реализация сервера

Код находится в [app.js](app.js). В индивидуальном задании данные хранятся в массиве товаров. При перезапуске сервер снова загружает четыре начальные записи. В режиме `--example` используется другая коллекция по адресу `/items`.

- `getProduct()` проверяет ID и передаёт найденный товар обработчику через `res.locals.product`.
- `validate()` проверяет обязательные поля, число в `price` и целый остаток в `stock`. При `PUT` надо передать все изменяемые поля, а при `PATCH` достаточно указать те, которые меняются.
- При запросе списка сервер сначала ищет совпадения по названию, затем сортирует их и берёт строки нужной страницы. Смещение рассчитывается как `(page - 1) * limit`.
- Для `POST /products/bulk` сначала проверяется весь массив. Если хотя бы одна запись неверная, товары из запроса не добавляются.
- В `access.log` записываются время, метод и адрес. Заключительный обработчик возвращает JSON при ошибках, включая `500` при неожиданном исключении.

**Код app.js**

```js
const express = require('express');
const { appendFileSync } = require('node:fs');
const { join } = require('node:path');

const app = express();
const port = Number(process.env.PORT ?? 3000);
const example = process.argv.includes('--example');
const path = example ? '/items' : '/products';
const log = process.env.ACCESS_LOG ?? join(__dirname, 'access.log');
const fields = example ? ['name', 'price', 'quantity'] : ['name', 'price', 'category', 'stock'];
const sortFields = ['id', ...fields];
let products = example ? [
  { id: 1, name: 'Товар 1', price: 100, quantity: 5 },
  { id: 2, name: 'Товар 2', price: 200, quantity: 3 },
  { id: 3, name: 'Товар 3', price: 300, quantity: 10 },
] : [
  { id: 1, name: 'Клавиатура', price: 1800, category: 'периферия', stock: 7 },
  { id: 2, name: 'Мышь', price: 950, category: 'периферия', stock: 15 },
  { id: 3, name: 'Кабель', price: 350, category: 'аксессуары', stock: 24 },
  { id: 4, name: 'Адаптер', price: 1200, category: 'аксессуары', stock: 8 },
];
let nextId = products.length + 1;

app.use((req, res, next) => {
  appendFileSync(log, `${new Date().toISOString()} ${req.method} ${req.originalUrl}\n`);
  next();
});
app.use(express.json({ limit: '32kb' }));

function integer(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
}

function validate(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
    return 'Передайте непустой JSON-объект';
  }
  for (const key of Object.keys(body)) {
    if (!fields.includes(key)) return `Неизвестное поле: ${key}`;
  }
  for (const key of fields) {
    if (!Object.hasOwn(body, key)) {
      if (!partial) return `Поле ${key} обязательно`;
      continue;
    }
    const value = body[key];
    if (key === 'name' || key === 'category') {
      if (typeof value !== 'string' || !value.trim()) return `Поле ${key} должно быть непустой строкой`;
    } else if (key === 'price') {
      if (!Number.isFinite(value) || value < 0) return 'price должен быть неотрицательным числом';
    } else if (!Number.isSafeInteger(value) || value < 0) {
      return `${key} должен быть неотрицательным целым числом`;
    }
  }
}

function clean(body) {
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [
    key, typeof value === 'string' ? value.trim() : value,
  ]));
}

function getProduct(req, res, next) {
  if (!integer(req.params.id)) return res.status(400).json({ error: 'Некорректный ID' });
  const product = products.find((item) => item.id === Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'Товар не найден' });
  res.locals.product = product;
  next();
}

app.get(path, (req, res) => {
  const { search = '', sort = 'id', order = 'asc', page = '1', limit = '10' } = req.query;
  if (typeof search !== 'string' || !sortFields.includes(sort) || !['asc', 'desc'].includes(order) ||
      !integer(page) || !integer(limit) || Number(limit) > 100) {
    return res.status(400).json({ error: 'Проверьте search, sort, order, page и limit (1–100)' });
  }
  const matches = products.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
  matches.sort((a, b) => {
    const compare = typeof a[sort] === 'string' ? a[sort].localeCompare(b[sort], 'ru') : a[sort] - b[sort];
    return compare * (order === 'desc' ? -1 : 1);
  });
  const start = (Number(page) - 1) * Number(limit);
  res.json({ count: matches.length, page: Number(page), limit: Number(limit),
    totalPages: Math.ceil(matches.length / Number(limit)), items: matches.slice(start, start + Number(limit)) });
});

app.get(`${path}/stats`, (req, res) => {
  const count = products.length;
  const sum = products.reduce((total, item) => total + item.price, 0);
  res.json({ count, averagePrice: count ? sum / count : null });
});

app.post(`${path}/bulk`, (req, res) => {
  if (!Array.isArray(req.body) || !req.body.length) {
    return res.status(400).json({ error: 'Нужен непустой массив товаров' });
  }
  for (let i = 0; i < req.body.length; i++) {
    const error = validate(req.body[i]);
    if (error) return res.status(400).json({ error: `Элемент ${i + 1}: ${error}` });
  }
  const created = req.body.map((item) => ({ id: nextId++, ...clean(item) }));
  products.push(...created);
  res.status(201).json(created);
});

app.post(path, (req, res) => {
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  const product = { id: nextId++, ...clean(req.body) };
  products.push(product);
  res.location(`${path}/${product.id}`).status(201).json(product);
});

app.delete(path, (req, res) => {
  products = [];
  res.status(204).end();
});

app.get(`${path}/:id/related`, getProduct, (req, res) => {
  const product = res.locals.product;
  res.json(products.filter((p) => p.id !== product.id && p.category === product.category));
});
app.get(`${path}/:id`, getProduct, (req, res) => res.json(res.locals.product));

function update(partial) {
  return (req, res) => {
    const error = validate(req.body, partial);
    if (error) return res.status(400).json({ error });
    Object.assign(res.locals.product, clean(req.body));
    res.json(res.locals.product);
  };
}
app.put(`${path}/:id`, getProduct, update(false));
app.patch(`${path}/:id`, getProduct, update(true));
app.delete(`${path}/:id`, getProduct, (req, res) => {
  const deleted = res.locals.product;
  products = products.filter((item) => item.id !== deleted.id);
  if (example) return res.json({ message: 'Элемент удалён', deleted });
  res.status(204).end();
});

app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof URIError) return res.status(400).json({ error: 'Ошибка кодирования в URL' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Некорректный JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Слишком большой запрос' });
  console.error(err.message);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(port, '127.0.0.1', () => console.log(`Сервер запущен на http://127.0.0.1:${port}`));
```

### 4.2. Настройка запуска в package.json

В общем [package.json](../package.json) используется скрипт `lab2`:

```json
{
  "scripts": {
    "lab2": "nodemon --watch lab2-http-methods --ignore '**/access.log' lab2-http-methods/app.js"
  }
}
```

Nodemon следит за файлами лабораторной. `access.log` исключён из наблюдения, поэтому запись каждого запроса не перезапускает сервер. Команды выполняются из папки с `package.json`. `npm ci` достаточно выполнить один раз после распаковки архива.

```bash
npm ci
npm run lab2
```

Оставить сервер запущенным. Адрес по умолчанию — `http://127.0.0.1:3000`. На сохранённых снимках проверки могут быть указаны другие локальные порты, заданные через `PORT`.

### 4.3. Проверка CRUD и дополнительных маршрутов

Для полной проверки импортировать [postman_collection.json](postman_collection.json) в Postman. После `npm run lab2` запускать папку `variant`. Папка `example` относится к запуску с `--example`. Для повторного прогона перезапустить сервер, чтобы вернуть начальные данные.

Создание товара можно проверить отдельно. При первом запуске запрос вернёт товар с ID `5`:

```bash
curl -i -X POST http://127.0.0.1:3000/products \
  -H 'Content-Type: application/json' \
  -d '{"name":"USB-хаб","price":1600,"stock":9,"category":"аксессуары"}'
```

Основная проверка шла в таком порядке:

| Запрос | HTTP | Что проверялось |
| --- | --- | --- |
| `GET /products` | 200 | В списке четыре начальных товара |
| `GET /products/2` | 200 | Получена мышь с ценой `950` |
| `POST /products` | 201 | Создан USB-хаб с ID `5` |
| `GET /products/5` | 200 | Из списка по ID читается только что добавленный товар |
| `PUT /products/5` | 200 | Переданы все поля, новая цена `1500` |
| `PATCH /products/5` с `{"stock":4}` | 200 | Остаток стал `4`, цена осталась `1500` |
| `GET /products?search=а&sort=price&order=desc&page=2&limit=2` | 200 | Найдены четыре совпадения. На второй странице адаптер и кабель |
| `POST /products/bulk` | 201 | Добавлены подставка и накладка с ID `6` и `7` |
| `POST /products/bulk` с отрицательной ценой второй записи | 400 | Ошибка во втором элементе, новые товары не добавлены |
| `GET /products/stats` | 200 | Семь товаров, средняя цена `914.2857142857143` |
| `GET /products/1/related` | 200 | Мышь из той же категории, сама клавиатура исключена |
| `POST /products` с одним полем `name` или сломанным JSON | 400 | Нет обязательной цены либо тело запроса не удалось разобрать |
| `GET /products?limit=101` и `GET /products/abc` | 400 | Отклонены слишком большой лимит и некорректный ID |
| `DELETE /products/5`, затем `GET /products/5` | 204, 404 | Удаление вернуло пустое тело, товар больше не находится |
| `DELETE /products`, затем `GET /products` | 204, 200 | Коллекция очищена, `count: 0` и `items: []` |
| `GET /missing` | 404 | Маршрут не найден |

В Newman выполнено 20 запросов и 20 проверок статуса, все прошли. Ошибка `500` проверена отдельным запуском: в `ACCESS_LOG` передан путь к каталогу, запись журнала завершилась ошибкой, а `GET /products` вернул `{"error":"Internal Server Error"}`. При штатном запуске запросы записываются в журнал.

**Результаты варианта 3** · [Текстовый вывод](results/variant.txt)

![Рисунок 3 — Чтение, создание и обновление товара через PUT и PATCH](results/variant-01.png)

**Рисунок 3 — Чтение, создание и обновление товара через PUT и PATCH**

![Рисунок 4 — Поиск, пагинация, массовое создание и статистика](results/variant-02.png)

**Рисунок 4 — Поиск, пагинация, массовое создание и статистика**

![Рисунок 5 — Проверка неверных данных и удаление товаров](results/variant-03.png)

**Рисунок 5 — Проверка неверных данных и удаление товаров**

![Рисунок 6 — Пустая коллекция после удаления и ответ на неизвестный маршрут](results/variant-04.png)

**Рисунок 6 — Пустая коллекция после удаления и ответ на неизвестный маршрут**

**Проверка обработки ошибки 500** · [Текстовый вывод](results/error.txt)

![Рисунок 7 — Ответ 500 и фрагмент серверного журнала](results/error-01.png)

**Рисунок 7 — Ответ 500 и фрагмент серверного журнала**

**Результат запуска варианта 3 в Newman** · [Текстовый вывод](results/newman-variant.txt)

![Рисунок 8 — Проверка HTTP-статусов коллекцией Newman](results/newman-variant-01.png)

**Рисунок 8 — Проверка HTTP-статусов коллекцией Newman**

## 5. Контрольные вопросы

1. **Как работает PATCH?** Сервер проверяет переданные поля и меняет только их. При изменении остатка через PATCH цена сохраняется.
2. **Как работает массовое удаление?** Запрос `DELETE /products` очищает массив и возвращает 204 с пустым телом.
3. **Как добавляется несколько товаров?** Сначала проверяются все элементы массива. ID выдаются и строки добавляются после успешной проверки всего запроса.
4. **Как обрабатывается внутренняя ошибка?** В конце цепочки Express стоит обработчик с аргументами `err, req, res, next`. Он возвращает JSON с кодом 500 для неожиданной ошибки.
5. **Как записываются запросы?** Первый обработчик добавляет в `access.log` время, метод и URL, затем передаёт запрос дальше.

## 6. Вывод

Запросы прошли от создания товара до очистки коллекции. Некорректная массовая вставка не изменила число записей. Коллекция Newman подтвердила 26 ожидаемых HTTP-статусов.

## 7. Источники

- [Express API](https://expressjs.com/en/5x/api.html)
- [Обработка ошибок Express](https://expressjs.com/en/guide/error-handling.html)
- [Запуск коллекций Newman](https://learning.postman.com/docs/collections/using-newman-cli/command-line-integration-with-newman/)

  [Ссылка на репозиторий](https://github.com/magatem1984-glitch/backend-development)
