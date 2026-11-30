-- Основные SQL-запросы для сайта «Барахолка»

-- 1. Лента активных объявлений (с категорией и контактами продавца)
SELECT
    a.id,
    a.title       AS ad_title,
    a.price,
    a.status,
    c.title       AS category,
    u.name        AS seller_name,
    u.contact     AS seller_contact
FROM ads AS a
JOIN categories AS c ON c.id = a.category_id
JOIN users      AS u ON u.id = a.user_id
WHERE a.status = 'продается'
ORDER BY a.id DESC;

-- 2. Фильтр активных объявлений по категории и цене (использует idx_ads_category_status)
SELECT
    a.id,
    a.title,
    a.price,
    u.name    AS seller_name,
    u.contact AS seller_contact
FROM ads AS a
JOIN users AS u ON u.id = a.user_id
WHERE a.category_id = 1
  AND a.status = 'продается'
  AND a.price <= 30000
ORDER BY a.price ASC;

-- 3. Поиск объявлений по ключевому слову
SELECT
    a.id,
    a.title,
    a.price,
    a.status,
    c.title AS category
FROM ads AS a
JOIN categories AS c ON c.id = a.category_id
WHERE a.status = 'продается'
  AND a.title LIKE '%ноутбук%'
ORDER BY a.price ASC;

-- 4. Статистика по категориям: сколько продается, сколько продано, средняя цена активных
SELECT
    c.id,
    c.title AS category,
    COUNT(a.id)                                                 AS total_ads,
    SUM(CASE WHEN a.status = 'продается' THEN 1 ELSE 0 END)     AS active_ads,
    SUM(CASE WHEN a.status = 'продано'   THEN 1 ELSE 0 END)     AS sold_ads,
    ROUND(AVG(CASE WHEN a.status = 'продается' THEN a.price END), 0) AS avg_active_price
FROM categories AS c
LEFT JOIN ads AS a ON a.category_id = c.id
GROUP BY c.id, c.title
ORDER BY active_ads DESC, c.id ASC;

-- 5. Личный кабинет: все объявления конкретного пользователя (использует idx_ads_user_id)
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

-- 6. Смена статуса объявления на «продано» (проверка владельца)
-- UPDATE ads
-- SET status = 'продано'
-- WHERE id = 1 AND user_id = 1;
