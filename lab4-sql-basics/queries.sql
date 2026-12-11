-- Начальные данные
INSERT INTO categories(id, name) VALUES
  (1, 'Периферия'), (2, 'Аксессуары'), (3, 'Хранение'), (4, 'Аудио');

INSERT INTO products(id, name, price, stock, category_id) VALUES
  (1, 'Клавиатура', 1800, 7, 1),
  (2, 'Мышь', 950, 15, 1),
  (3, 'Кабель', 350, 24, 2),
  (4, 'Адаптер', 1200, 8, 2),
  (5, 'SSD', 4500, 6, 3),
  (6, 'USB-хаб', 1600, 9, 2);

SELECT * FROM products ORDER BY id;
SELECT * FROM products WHERE stock >= 10 ORDER BY id;
UPDATE products SET stock = 12 WHERE id = 2;
SELECT id, name, stock FROM products WHERE id = 2;
DELETE FROM products WHERE id = 6;
SELECT COUNT(*) AS remaining FROM products;

-- Сортировка и две страницы
SELECT id, name, price FROM products ORDER BY name ASC, id ASC;
SELECT id, name, price FROM products ORDER BY price DESC, id ASC;
SELECT id, name, price FROM products ORDER BY price, id LIMIT 2 OFFSET 0;
SELECT id, name, price FROM products ORDER BY price, id LIMIT 2 OFFSET 2;

-- Фильтры и агрегаты
SELECT id, name FROM products WHERE name LIKE '%бель%' ORDER BY id;
SELECT id, name, price FROM products WHERE price BETWEEN 900 AND 2000 ORDER BY price;
SELECT id, name, category_id FROM products WHERE category_id IN (1, 3) ORDER BY id;
SELECT COUNT(*) AS count, AVG(price) AS average_price,
       MAX(price) AS max_price, MIN(price) AS min_price, SUM(stock) AS total_stock
FROM products;
SELECT category_id, COUNT(*) AS count, AVG(price) AS average_price
FROM products GROUP BY category_id ORDER BY category_id;

-- Связь и объединения
SELECT p.id, p.name, c.name AS category
FROM products AS p INNER JOIN categories AS c ON c.id = p.category_id
ORDER BY p.id;

SELECT c.name AS category, COUNT(p.id) AS count
FROM categories AS c LEFT JOIN products AS p ON p.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

SELECT c.name AS category, COUNT(p.id) AS count
FROM categories AS c INNER JOIN products AS p ON p.category_id = c.id
GROUP BY c.id, c.name HAVING COUNT(p.id) >= 2 ORDER BY c.id;

SELECT id, name, price FROM products
WHERE price > (SELECT AVG(price) FROM products)
ORDER BY price, id;

-- Транзакция с сохранением
BEGIN;
UPDATE products SET stock = stock + 5 WHERE id = 1;
COMMIT;
SELECT id, stock AS after_commit FROM products WHERE id = 1;

-- Отмена транзакции
BEGIN;
UPDATE products SET stock = 0 WHERE id = 1;
SELECT id, stock AS before_rollback FROM products WHERE id = 1;
ROLLBACK;
SELECT id, stock AS after_rollback FROM products WHERE id = 1;

PRAGMA foreign_key_check;
EXPLAIN QUERY PLAN SELECT id, name FROM products WHERE category_id = 1;
