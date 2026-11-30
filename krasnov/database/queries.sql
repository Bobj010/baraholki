-- Типовые SQL-запросы для доски объявлений «Лавка»

-- 1. Все активные объявления с категорией и контактом продавца
SELECT
    a.id,
    a.title   AS ad_title,
    a.price,
    a.status,
    c.title   AS category,
    u.name    AS seller_name,
    u.contact AS seller_contact
FROM ads AS a
JOIN categories AS c ON c.id = a.category_id
JOIN users      AS u ON u.id = a.user_id
WHERE a.status = 'продается'
ORDER BY a.id DESC;

-- 2. Фильтр по категории, статусу и максимальной цене (сайдбар каталога)
SELECT
    a.id,
    a.title,
    a.price,
    u.name    AS seller_name,
    u.contact AS seller_contact
FROM ads AS a
JOIN users AS u ON u.id = a.user_id
WHERE a.category_id = 2
  AND a.status = 'продается'
  AND a.price <= 5000
ORDER BY a.price ASC;

-- 3. Поиск по названию товара
SELECT
    a.id,
    a.title,
    a.price,
    a.status,
    c.title AS category
FROM ads AS a
JOIN categories AS c ON c.id = a.category_id
WHERE a.title LIKE '%гитар%'
ORDER BY a.id DESC;

-- 4. Подсчёт объявлений по категориям (для счётчиков в сайдбаре)
SELECT
    c.id,
    c.title AS category,
    COUNT(a.id) AS total_ads,
    SUM(CASE WHEN a.status = 'продается' THEN 1 ELSE 0 END) AS active_ads,
    SUM(CASE WHEN a.status = 'продано'   THEN 1 ELSE 0 END) AS sold_ads
FROM categories AS c
LEFT JOIN ads AS a ON a.category_id = c.id
GROUP BY c.id, c.title
ORDER BY c.id ASC;

-- 5. Таблица объявлений в личном кабинете пользователя
SELECT
    a.id,
    a.title,
    a.price,
    a.status,
    c.title AS category
FROM ads AS a
JOIN categories AS c ON c.id = a.category_id
WHERE a.user_id = 1
ORDER BY a.id DESC;

-- 6. Обновление статуса лота владельцем
-- UPDATE ads SET status = 'продано' WHERE id = 1 AND user_id = 1;
