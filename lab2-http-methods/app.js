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
