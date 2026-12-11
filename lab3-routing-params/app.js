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
