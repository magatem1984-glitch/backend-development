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
