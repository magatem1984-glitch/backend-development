# Лабораторная работа № 4

## Основы SQL и работа с SQLite

**Выполнил** — Темирханов Магомед Закриевич  
**Группа** — ПИЖ-б-о-25-1  
**Вариант** — 3, продвинутый уровень  
**Среда** — SQLite через Python 3

## 1. Цель работы

Создать базу товаров и категорий. Выполнить CRUD, запросы с объединениями и проверить сохранение и откат транзакции.

## 2. Краткая теория

SQLite хранит таблицы в файле. `CREATE TABLE` задаёт столбцы и ограничения, а `INSERT`, `SELECT`, `UPDATE`, `DELETE` работают со строками. Внешний ключ связывает товары с категориями.

Для группировки применяется `GROUP BY`, для фильтра по группам — `HAVING`. Транзакция объединяет изменения, которые можно подтвердить или отменить. Индекс помогает SQLite находить строки по указанному полю.

## 3. Практический пример

В примере создаётся таблица городов. Скрипт добавляет шесть записей, выбирает города по населению, показывает три крупнейших, меняет население Москвы, удаляет одну строку и считает города по странам.

```bash
cd lab4-sql-basics
python3 demo.py --example
```

**Код `example.sql`**

```sql
CREATE TABLE cities (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  population INTEGER NOT NULL,
  country TEXT NOT NULL,
  area REAL NOT NULL
);
INSERT INTO cities VALUES
  (1, 'Москва', 13000000, 'Россия', 2561),
  (2, 'Санкт-Петербург', 5600000, 'Россия', 1439),
  (3, 'Новосибирск', 1600000, 'Россия', 505),
  (4, 'Екатеринбург', 1500000, 'Россия', 1112),
  (5, 'Казань', 1250000, 'Россия', 425),
  (6, 'Алматы', 2000000, 'Казахстан', 682);
SELECT * FROM cities ORDER BY id;
SELECT * FROM cities WHERE population > 1500000 ORDER BY id;
SELECT * FROM cities ORDER BY population DESC LIMIT 3;
UPDATE cities SET population = 13500000 WHERE id = 1;
DELETE FROM cities WHERE id = 6;
SELECT * FROM cities ORDER BY id;
SELECT country, COUNT(*) AS count FROM cities GROUP BY country;
```

**Выполнение практического примера** · [Текстовый вывод](results/example.txt)

![Рисунок 1 — Выполнение практического примера, снимок 1](results/example-01.png)

**Рисунок 1 — Выполнение практического примера, снимок 1**

![Рисунок 2 — Выполнение практического примера, снимок 2](results/example-02.png)

**Рисунок 2 — Выполнение практического примера, снимок 2**

## 4. Выполнение индивидуального задания

Для варианта 3 продвинутого уровня требовалось:

1. Создать таблицы товаров и категорий. Связать их внешним ключом и добавить начальные данные.
2. Показать выборку, обновление и удаление товара. Подготовить сортировку, две страницы результатов и фильтры `LIKE`, `BETWEEN` и `IN`.
3. Посчитать статистику по всей таблице и по категориям. Показать `INNER JOIN`, `LEFT JOIN`, группировку с `HAVING` и подзапрос.
4. Выполнить транзакции с сохранением (`COMMIT`) и отменой (`ROLLBACK`).
5. Создать индексы, проверить внешний ключ и посмотреть план выполнения запроса.

### 4.1. Реализация базы и запросов

1. [init_db.sql](init_db.sql) включает проверку внешних ключей, создаёт таблицы `categories` и `products`, связывает их через `products.category_id` и добавляет индексы по категории и цене.
2. [queries.sql](queries.sql) добавляет четыре категории и шесть товаров, затем выполняет CRUD, сортировку, фильтрацию, агрегаты, объединения таблиц и транзакции.
3. [demo.py](demo.py) открывает файл SQLite и выполняет SQL-инструкции по очереди. В консоли выводятся запрос, его результат или количество изменённых строк. Для практического примера аргумент `--example` выбирает отдельный файл `example.sql`.

В `LEFT JOIN` используется `COUNT(p.id)`. Для категории без товаров ID товара равен `NULL`, поэтому «Аудио» получает счётчик `0`. Для двух страниц задан одинаковый порядок `ORDER BY price, id`, чтобы расположение записей с одинаковой ценой было определённым.

**init_db.sql**

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  price REAL NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL CHECK (stock >= 0),
  category_id INTEGER NOT NULL REFERENCES categories(id)
);

CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_price ON products(price);
```

**queries.sql**

```sql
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
```

**demo.py**

```python
import argparse
import sqlite3
import tempfile
from pathlib import Path


def run(connection, file):
    statement = ""
    for line in file.read_text(encoding="utf-8").splitlines():
        if line.lstrip().startswith("--"):
            continue
        statement += line + "\n"
        if not sqlite3.complete_statement(statement):
            continue
        print("\n" + statement.strip())
        cursor = connection.execute(statement)
        if cursor.description:
            print(" | ".join(column[0] for column in cursor.description))
            rows = cursor.fetchall()
            for row in rows:
                print(" | ".join(map(str, row)))
            if not rows:
                print("(0 строк)")
        elif cursor.rowcount >= 0:
            print(f"Изменено строк: {cursor.rowcount}")
        else:
            print("OK")
        statement = ""
    if statement.strip():
        raise ValueError(f"В файле {file.name} есть незавершённый запрос")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--example", action="store_true")
    parser.add_argument("--db", type=Path)
    args = parser.parse_args()
    base = Path(__file__).resolve().parent
    if args.db is None:
        db = Path(tempfile.mkdtemp(prefix="backend-lab4-")) / "lab4.sqlite"
    else:
        db = args.db
        if db.exists():
            parser.error("Укажите имя нового файла БД. Существующий файл не изменяется.")
    print(f"SQLite {sqlite3.sqlite_version}. Файл: {db}")
    names = ("example.sql",) if args.example else ("init_db.sql", "queries.sql")
    with sqlite3.connect(db, isolation_level=None) as connection:
        for name in names:
            run(connection, base / name)


if __name__ == "__main__":
    main()
```

### 4.2. Запуск скрипта

Из корня архива выполнить:

```bash
cd lab4-sql-basics
python3 demo.py
```

Скрипт создаёт новую базу во временной папке и выводит её путь. Чтобы сохранить базу рядом со скриптом, можно запустить `python3 demo.py --db lab4.sqlite`, указав ещё не существующее имя файла.

### 4.3. Проверка SQL-запросов

| Операция | Что получилось |
| --- | --- |
| `INSERT` и `SELECT * FROM products` | Созданы четыре категории и шесть товаров |
| `WHERE stock >= 10` | Найдены мышь и кабель |
| `UPDATE`, затем `DELETE` | Остаток мышей стал равен 12, USB-хаб удалён. В таблице осталось пять товаров |
| `ORDER BY name ASC`, `ORDER BY price DESC` | Построены отдельные списки по названию и по убыванию цены |
| `LIMIT 2 OFFSET 0` и `LIMIT 2 OFFSET 2` | На первой странице кабель и мышь, на второй адаптер и клавиатура |
| `LIKE '%бель%'`, `BETWEEN 900 AND 2000`, `IN (1, 3)` | По подстроке найден кабель, по диапазону цен — мышь, адаптер и клавиатура, по категориям — клавиатура, мышь и SSD |
| Агрегаты по всей таблице | 5 товаров, средняя цена 1760, минимум 350, максимум 4500, суммарный остаток 57 |
| `GROUP BY category_id` | Средние цены 1375 для периферии, 775 для аксессуаров и 4500 для хранения |
| `INNER JOIN` и `LEFT JOIN` | К товарам добавлены названия категорий. `LEFT JOIN` также показал «Аудио» с нулём товаров |
| `GROUP BY … HAVING COUNT(p.id) >= 2` | Остались «Периферия» и «Аксессуары» |
| Подзапрос `price > (SELECT AVG(price) FROM products)` | Дороже средней цены оказались клавиатура и SSD |
| `BEGIN`, `UPDATE`, `COMMIT` | Остаток клавиатур увеличился с 7 до 12 |
| `BEGIN`, `UPDATE`, `ROLLBACK` | Внутри транзакции остаток стал 0, после отмены вернулся к 12 |
| `PRAGMA foreign_key_check` | Нарушений внешнего ключа нет |
| `EXPLAIN QUERY PLAN` | Для поиска по категории SQLite использовал индекс `idx_products_category` |

**Результаты варианта 3** · [Текстовый вывод](results/variant.txt)

![Рисунок 3 — Создание базы и таблиц](results/variant-01.png)

**Рисунок 3 — Создание базы и таблиц**

![Рисунок 4 — Добавление, выборка и обновление товаров](results/variant-02.png)

**Рисунок 4 — Добавление, выборка и обновление товаров**

![Рисунок 5 — Удаление, сортировка и первая страница списка](results/variant-03.png)

**Рисунок 5 — Удаление, сортировка и первая страница списка**

![Рисунок 6 — Вторая страница списка, фильтрация и общая статистика](results/variant-04.png)

**Рисунок 6 — Вторая страница списка, фильтрация и общая статистика**

![Рисунок 7 — Группировка по категориям, INNER JOIN и LEFT JOIN](results/variant-05.png)

**Рисунок 7 — Группировка по категориям, INNER JOIN и LEFT JOIN**

![Рисунок 8 — Группировка с HAVING, подзапрос и сохранение транзакции](results/variant-06.png)

**Рисунок 8 — Группировка с HAVING, подзапрос и сохранение транзакции**

![Рисунок 9 — Отмена транзакции, проверка внешнего ключа и план запроса](results/variant-07.png)

**Рисунок 9 — Отмена транзакции, проверка внешнего ключа и план запроса**

## 5. Контрольные вопросы

1. **Что делает внешний ключ?** Требует, чтобы у товара была строка с таким ID в таблице категорий. В SQLite проверка включена через `PRAGMA foreign_keys = ON`.
2. **Чем отличаются INNER JOIN и LEFT JOIN?** `INNER JOIN` берёт совпавшие пары. `LEFT JOIN` также сохраняет строки левой таблицы, у которых пары нет.
3. **Что делает подзапрос?** Внутренний `SELECT AVG(price)` считает среднюю цену. Основной запрос выбирает товары дороже этой цены.
4. **Что делают BEGIN, COMMIT и ROLLBACK?** `BEGIN` начинает транзакцию, `COMMIT` сохраняет изменения, `ROLLBACK` отменяет изменения текущей транзакции.
5. **Зачем нужен индекс?** Чтобы искать по столбцу без полного просмотра таблицы. В работе индекс создан по `category_id`, а использование видно в плане запроса.

## 6. Вывод

В базе проверены связь товаров с категориями, выборки и изменение данных. Откат вернул значение, установленное предыдущей транзакцией, а проверка внешних ключей выдала ноль нарушений.

## 7. Источники

- [Python sqlite3](https://docs.python.org/3/library/sqlite3.html)
- [SQLite SELECT](https://www.sqlite.org/lang_select.html)
- [SQLite Foreign Keys](https://www.sqlite.org/foreignkeys.html)
- [SQLite Transactions](https://www.sqlite.org/lang_transaction.html)

  [Ссылка на репозиторий](https://github.com/magatem1984-glitch/backend-development)
