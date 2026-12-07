const express = require('express');

const app = express();
const port = Number(process.env.PORT ?? 3000);
const example = process.argv.includes('--example');

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});

if (example) {
  app.get('/', (req, res) => res.send('Добро пожаловать на базовый сервер!'));
  app.get('/api/status', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
  app.get('/api/info', (req, res) => res.json({ author: 'Student', version: '1.0.0' }));
  app.get('/api/users/:id', (req, res) => {
    res.json({ message: 'Информация о пользователе', userId: req.params.id });
  });
} else {
  const brands = [{ id: 1, name: 'Vector' }, { id: 2, name: 'Nord' }];
  const products = [
    { id: 1, name: 'Клавиатура', price: 1800, brandId: 1 },
    { id: 2, name: 'Мышь', price: 950, brandId: 2 },
  ];
  const books = [{ id: 1, title: 'Капитанская дочка', genre: 'Повесть' }];
  app.get('/', (req, res) => res.send('Привет, мир!'));
  app.get('/api/info', (req, res) => res.json({ server: 'Node', port }));
  app.get('/api/books', (req, res) => res.json(books));
  app.get('/api/genres', (req, res) => res.json(['Повесть', 'Роман']));
  app.get('/api/products', (req, res) => res.json(products));
  app.get('/api/brands', (req, res) => res.json(brands));
  app.get('/api/products/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id)) {
      return res.status(400).json({ error: 'ID должен быть положительным целым числом' });
    }
    const product = products.find((item) => item.id === id);
    if (!product) {
      return res.status(404).json({ error: 'Not Found' });
    }
    res.json(product);
  });
}

app.use((req, res) => res.status(404).json({ error: 'Not Found' }));
app.listen(port, '127.0.0.1', () => console.log(`Сервер запущен на http://127.0.0.1:${port}`));
