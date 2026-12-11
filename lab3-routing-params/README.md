# Лабораторная работа № 3

## Маршрутизация и параметры запроса

**Выполнил** — Темирханов Магомед Закриевич  
**Группа** — ПИЖ-б-о-25-1  
**Вариант** — 3, продвинутый уровень  
**Среда** — Node.js и Express

## 1. Цель работы

Научиться получать параметры из пути и строки запроса. Реализовать вложенные маршруты, фильтрацию и пагинацию товаров.

## 2. Краткая теория

Параметр пути определяет объект или часть иерархии. Например, в `/categories/2/items/3` сервер получает два идентификатора. Значения после `?` задают настройки выборки и читаются отдельно через `req.query`.

Для выдачи списка сервер сначала отбирает записи по фильтру и поиску, затем сортирует и возвращает нужный фрагмент. `count` содержит число совпадений до разбиения списка на страницы.

## 3. Практический пример

В примере используются города. Запросы показывают список городов страны, площадь, поиск города по названию, сортировку по населению, разбиение на страницы и карточку с районами и достопримечательностями.

Выполнить из корня архива после `npm ci`.

```bash
npm run lab3 -- --example
```

Сервер по умолчанию слушает `http://127.0.0.1:3000`. Для запуска другой работы на том же порту сначала завершить текущую через Ctrl+C. В протоколах проверки использовался свободный локальный порт.

**Выполнение практического примера** · [Текстовый вывод](results/example.txt)

![Рисунок 1 — Выполнение практического примера, снимок 1](results/example-01.png)

**Рисунок 1 — Выполнение практического примера, снимок 1**

![Рисунок 2 — Выполнение практического примера, снимок 2](results/example-02.png)

**Рисунок 2 — Выполнение практического примера, снимок 2**

![Рисунок 3 — Выполнение практического примера, снимок 3](results/example-03.png)

**Рисунок 3 — Выполнение практического примера, снимок 3**

## 4. Выполнение индивидуального задания

Для варианта 3 продвинутого уровня требовалось:

1. Получать данные о товаре, его отзывах и товарах категории по параметрам из пути.
2. Добавить вложенные маршруты для категории, товара в категории и комментария к записи пользователя.
3. Поддержать поиск, сортировку, фильтрацию и разбиение списка на страницы через параметры запроса.
4. Вернуть коллекцию брендов и статистику по ценам товаров.
5. Различать ошибки параметров (`400`), отсутствие ресурса или маршрута (`404`) и непредвиденный сбой сервера (`500`).
6. Логировать время, метод, URL и IP клиента. Настроить автоматический перезапуск.

### 4.1. Реализация сервера

Код находится в [app.js](app.js). В обычном режиме используются товары, категории, бренды, отзывы и комментарии. Аргумент `--example` переключает сервер на маршруты практического примера о городах.

- `req.params` содержит значения из пути. Для числовых ID функция `positive()` проверяет формат, а `lookup()` ищет запись по ID.
- В маршруте `/categories/:cat/products` категория ищется по числовому ID или названию. Для `/categories/:catId/items/:itemId` сервер дополнительно проверяет, что найденный товар принадлежит указанной категории.
- `req.query` задаёт отбор списка. `paginated()` выполняет поиск по названию, применяет фильтр `category:название` или `price:число`, сортирует по `id`, `name`, `price` или `stock` и возвращает одну страницу. `count` содержит число совпадений до пагинации, а `items` — записи текущей страницы.
- Список отзывов фильтруется по `productId`. Комментарий ищется по сочетанию пользователя, записи и ID комментария.
- Неизвестный путь обрабатывается маршрутом `/{*path}`. В консоль попадают время, метод, полный URL и IP клиента.

**Код app.js**

```js
const express = require('express');

const app = express();
const port = Number(process.env.PORT ?? 3000);
const example = process.argv.includes('--example');

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function positive(value, name) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new RequestError(400, `${name}: нужно положительное целое число`);
  }
  return Number(value);
}

function lookup(items, id, label) {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new RequestError(404, `${label}: запись не найдена`);
  return item;
}

function paginated(items, query, sortFields, filters) {
  const { search = '', sort = 'id', order = 'asc', page = '1', limit = '10', filter } = query;
  const number = positive(page, 'page');
  const size = positive(limit, 'limit');
  if (size > 100) throw new RequestError(400, 'limit должен быть от 1 до 100');
  if (typeof search !== 'string') throw new RequestError(400, 'search должен быть строкой');
  if (!sortFields.includes(sort)) throw new RequestError(400, `sort: ${sortFields.join(', ')}`);
  if (!['asc', 'desc'].includes(order)) throw new RequestError(400, 'order должен быть asc или desc');

  let result = items.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()));
  if (filter !== undefined) {
    const parts = typeof filter === 'string' && /^([^:]+):([^:]+)$/.exec(filter);
    if (!parts || !Object.hasOwn(filters, parts[1])) {
      throw new RequestError(400, `filter: поле:значение. Поля: ${Object.keys(filters).join(', ')}`);
    }
    const value = filters[parts[1]](parts[2]);
    result = result.filter((item) => item[parts[1]] === value);
  }
  result.sort((a, b) => {
    const comparison = typeof a[sort] === 'string' ? a[sort].localeCompare(b[sort], 'ru') : a[sort] - b[sort];
    return comparison * (order === 'desc' ? -1 : 1);
  });
  const start = (number - 1) * size;
  return { count: result.length, page: number, limit: size,
    totalPages: Math.ceil(result.length / size), items: result.slice(start, start + size) };
}

function textValue(value) {
  if (!value.trim()) throw new RequestError(400, 'Значение фильтра не должно быть пустым');
  return value.trim().toLowerCase();
}

function priceValue(value) {
  if (!/^\d+(\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
    throw new RequestError(400, 'price должен быть неотрицательным числом');
  }
  return Number(value);
}

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} IP=${req.ip}`);
  next();
});

if (example) {
  const cities = [
    { id: 1, name: 'Москва', population: 13000000, country: 'россия', area: 2561 },
    { id: 2, name: 'Санкт-Петербург', population: 5600000, country: 'россия', area: 1439 },
    { id: 3, name: 'Новосибирск', population: 1600000, country: 'россия', area: 505 },
    { id: 4, name: 'Екатеринбург', population: 1500000, country: 'россия', area: 1112 },
    { id: 5, name: 'Казань', population: 1250000, country: 'россия', area: 425 },
  ];
  const city = (raw) => lookup(cities, positive(raw, 'id'), 'Город');
  function list(req, res) {
    const result = paginated(cities, req.query, ['id', 'name', 'population', 'area'], { country: textValue });
    const country = req.query.country;
    if (country === undefined) return res.json({ ...result, cities: result.items });
    if (typeof country !== 'string') throw new RequestError(400, 'country должен быть строкой');
    const filtered = cities.filter((entry) => entry.country === textValue(country));
    const selected = paginated(filtered, req.query, ['id', 'name', 'population', 'area'], { country: textValue });
    res.json({ ...selected, cities: selected.items });
  }
  app.get(['/cities', '/cities/search'], list);
  app.get('/cities/:id', (req, res) => res.json(city(req.params.id)));
  app.get('/cities/:id/area', (req, res) => {
    const selected = city(req.params.id);
    res.json({ id: selected.id, name: selected.name, area: selected.area });
  });
  app.get('/cities/:id/details', (req, res) => {
    const selected = city(req.params.id);
    const districts = [
      { id: 1, name: 'Центральный', cityId: selected.id },
      { id: 2, name: 'Северный', cityId: selected.id },
    ];
    res.json({ city: selected, districts, attractions: ['Кремль', 'Парк', 'Музей'] });
  });
  app.get('/countries/:country/cities', (req, res) => {
    const found = cities.filter((entry) => entry.country === textValue(req.params.country));
    res.json({ count: found.length, cities: found });
  });
  app.get('/countries/:country/cities/:id', (req, res) => {
    const selected = city(req.params.id);
    if (selected.country !== textValue(req.params.country)) throw new RequestError(404, 'Город не в этой стране');
    res.json(selected);
  });
} else {
  const brands = [{ id: 1, name: 'Vector' }, { id: 2, name: 'Nord' }];
  const categories = [{ id: 1, name: 'периферия' }, { id: 2, name: 'аксессуары' }];
  const products = [
    { id: 1, name: 'Клавиатура', price: 1800, stock: 7, category: 'периферия', categoryId: 1, brandId: 1 },
    { id: 2, name: 'Мышь', price: 950, stock: 15, category: 'периферия', categoryId: 1, brandId: 2 },
    { id: 3, name: 'Кабель', price: 350, stock: 24, category: 'аксессуары', categoryId: 2, brandId: 2 },
    { id: 4, name: 'Адаптер', price: 1200, stock: 8, category: 'аксессуары', categoryId: 2, brandId: 1 },
  ];
  const reviews = [{ id: 1, productId: 1, text: 'Удобные клавиши', rating: 5 }];
  const comments = [{ id: 3, userId: 1, postId: 2, text: 'Спасибо за обзор' }];
  const product = (raw) => lookup(products, positive(raw, 'id'), 'Товар');
  function category(raw) {
    if (/^\d+$/.test(raw)) return lookup(categories, positive(raw, 'catId'), 'Категория');
    const selected = categories.find((entry) => entry.name === textValue(raw));
    if (!selected) throw new RequestError(404, 'Категория не найдена');
    return selected;
  }
  function list(req, res, items) {
    res.json(paginated(items, req.query, ['id', 'name', 'price', 'stock'], {
      category: textValue,
      price: priceValue,
    }));
  }
  app.get('/products', (req, res) => list(req, res, products));
  app.get('/products/stats', (req, res) => {
    const prices = products.map((p) => p.price);
    res.json({ count: prices.length, averagePrice: prices.reduce((a, b) => a + b, 0) / prices.length,
      minPrice: Math.min(...prices), maxPrice: Math.max(...prices) });
  });
  app.get('/brands', (req, res) => res.json(brands));
  app.get('/products/:id', (req, res) => res.json(product(req.params.id)));
  app.get('/products/:id/reviews', (req, res) => {
    const selected = product(req.params.id);
    res.json(reviews.filter((r) => r.productId === selected.id));
  });
  app.get('/categories/:cat/products', (req, res) => {
    const selected = category(req.params.cat);
    list(req, res, products.filter((p) => p.categoryId === selected.id));
  });
  app.get('/categories/:catId/items', (req, res) => {
    const selected = lookup(categories, positive(req.params.catId, 'catId'), 'Категория');
    list(req, res, products.filter((p) => p.categoryId === selected.id));
  });
  app.get('/categories/:catId/items/:itemId', (req, res) => {
    const selected = lookup(categories, positive(req.params.catId, 'catId'), 'Категория');
    const item = lookup(products, positive(req.params.itemId, 'itemId'), 'Товар');
    if (item.categoryId !== selected.id) throw new RequestError(404, 'В категории нет этого товара');
    res.json(item);
  });
  app.get('/users/:userId/posts/:postId/comments/:commentId', (req, res) => {
    const userId = positive(req.params.userId, 'userId');
    const postId = positive(req.params.postId, 'postId');
    const id = positive(req.params.commentId, 'commentId');
    res.json(lookup(comments.filter((c) => c.userId === userId && c.postId === postId), id, 'Комментарий'));
  });
}
app.all('/{*path}', (req, res) => res.status(404).json({ error: 'Маршрут не найден' }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof RequestError) return res.status(err.status).json({ error: err.message });
  if (err instanceof URIError) return res.status(400).json({ error: 'Ошибка кодирования в URL' });
  console.error(err.message);
  res.status(500).json({ error: 'Internal Server Error' });
});

app.listen(port, '127.0.0.1', () => console.log(`Сервер запущен на http://127.0.0.1:${port}`));
```

### 4.2. Настройка запуска в package.json

В общем [package.json](../package.json) используется скрипт `lab3`:

```json
{
  "scripts": {
    "lab3": "nodemon --watch lab3-routing-params lab3-routing-params/app.js"
  }
}
```

Nodemon следит за файлами лабораторной и перезапускает `app.js` после изменения кода. Команды выполняются из папки с `package.json`. `npm ci` достаточно выполнить один раз после распаковки архива.

```bash
npm ci
npm run lab3
```

Оставить сервер запущенным. Адрес по умолчанию — `http://127.0.0.1:3000`. На сохранённых снимках проверки могут быть указаны другие локальные порты, заданные через `PORT`.

### 4.3. Проверка маршрутизации и параметров

Для просмотра кода ответа и JSON использованы запросы к локальному серверу. Пример вложенного маршрута с сортировкой и лимитом:

```bash
curl -i 'http://127.0.0.1:3000/categories/2/items?sort=price&order=desc&limit=1'
curl -i 'http://127.0.0.1:3000/products?filter=price:950'
curl -i 'http://127.0.0.1:3000/categories/1/items/3'
```

| Запрос | HTTP | Что вернулось |
| --- | --- | --- |
| `GET /products` | 200 | Четыре товара и данные о странице |
| `GET /products/1` | 200 | Карточка клавиатуры |
| `GET /products/1/reviews` и `GET /products/2/reviews` | 200 | У клавиатуры отзыв с оценкой 5, у мыши пустой список |
| `GET /categories/периферия/products` | 200 | Клавиатура и мышь |
| `GET /products?search=а&sort=price&order=desc&page=1&limit=2` | 200 | Три совпадения, на первой странице клавиатура и адаптер |
| `GET /products?filter=category:аксессуары` | 200 | Кабель и адаптер |
| `GET /products?filter=price:950` | 200 | Мышь |
| `GET /categories/2/items?sort=price&order=desc&limit=1` | 200 | В категории два товара, первым показан адаптер |
| `GET /categories/2/items/3` | 200 | Кабель категории «аксессуары» |
| `GET /users/1/posts/2/comments/3` | 200 | Комментарий «Спасибо за обзор» |
| `GET /brands` | 200 | Vector и Nord |
| `GET /products/stats` | 200 | 4 товара, средняя цена 1075, минимум 350, максимум 1800 |
| `GET /products/abc` | 400 | Ожидался положительный целый ID |
| `GET /products?filter=weight:1` и `GET /products?limit=101` | 400 | Отклонены неподдерживаемый фильтр и лимит больше 100 |
| `GET /products/999` | 404 | Товара с таким ID нет |
| `GET /categories/1/items/3` | 404 | Кабель существует, но относится к другой категории |
| `GET /missing/route` | 404 | Маршрут не найден |

Отдельно вызван проверочный сбой сортировки. Запрос `GET /products?sort=name` вернул `500` и JSON `{"error":"Internal Server Error"}`. В нормальном режиме журнал содержит время, метод, URL и IP. На снимке Nodemon виден повторный запуск после изменения `app.js`.

**Результаты варианта 3** · [Текстовый вывод](results/variant.txt)

![Рисунок 4 — Базовые маршруты товаров, отзывы и категории](results/variant-01.png)

**Рисунок 4 — Базовые маршруты товаров, отзывы и категории**

![Рисунок 5 — Поиск, фильтрация и параметры вложенных маршрутов](results/variant-02.png)

**Рисунок 5 — Поиск, фильтрация и параметры вложенных маршрутов**

![Рисунок 6 — Бренды, статистика и проверка ошибочных параметров](results/variant-03.png)

**Рисунок 6 — Бренды, статистика и проверка ошибочных параметров**

![Рисунок 7 — Обработка неизвестного маршрута и журнал запросов](results/variant-04.png)

**Рисунок 7 — Обработка неизвестного маршрута и журнал запросов**

**Проверка обработки ошибки 500** · [Текстовый вывод](results/error.txt)

![Рисунок 8 — Ответ 500 при проверочном сбое сортировки](results/error-01.png)

**Рисунок 8 — Ответ 500 при проверочном сбое сортировки**

**Автоперезапуск после изменения app.js** · [Текстовый вывод](results/watch.txt)

![Рисунок 9 — Перезапуск сервера после изменения app.js](results/watch-01.png)

**Рисунок 9 — Перезапуск сервера после изменения app.js**

## 5. Контрольные вопросы

1. **Как совместить параметры пути и запроса?** В `/categories/2/items?limit=1` число 2 берётся из `req.params`, а лимит — из `req.query`.
2. **Как связаны параметры вложенного маршрута?** При запросе товара внутри категории сервер проверяет оба ID и принадлежность товара этой категории.
3. **Зачем wildcard ставят последним?** Он совпадает с любым путём. Сначала должны проверяться конкретные маршруты, затем можно вернуть 404.
4. **Как записывается IP клиента?** Функция перед маршрутами берёт IP из `req.ip` и выводит его вместе со временем, методом и URL.
5. **Как ограничивается размер выдачи?** Значение `limit` преобразуется в целое число и проверяется на диапазон 1–100. Ошибка даёт HTTP 400.

## 6. Вывод

Проверены вложенные пути, фильтры по цене и категории, пограничные значения пагинации и коды 400, 404 и 500. Средняя цена всех четырёх товаров равна 1075.

## 7. Источники

- [Маршрутизация Express](https://expressjs.com/en/guide/routing.html)
- [Обработка ошибок Express](https://expressjs.com/en/guide/error-handling.html)
- [Nodemon](https://nodemon.io/)

  [Ссылка на репозиторий](https://github.com/magatem1984-glitch/backend-development)
