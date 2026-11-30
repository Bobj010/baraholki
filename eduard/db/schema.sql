-- Схема базы данных для сайта «Барахолка» (SQLite 3)
-- Включение строгой проверки внешних ключей (в SQLite по умолчанию выключена)
PRAGMA foreign_keys = ON;

-- Удаление таблиц в порядке зависимостей для чистого пересоздания
DROP TABLE IF EXISTS ads;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- 1. Таблица пользователей
CREATE TABLE users (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT    NOT NULL CHECK (length(trim(name)) > 0),
    email    TEXT    NOT NULL UNIQUE CHECK (instr(email, '@') > 1),
    password TEXT    NOT NULL CHECK (length(password) >= 6),
    contact  TEXT    NOT NULL CHECK (length(trim(contact)) >= 5)
);

-- 2. Таблица категорий товаров
CREATE TABLE categories (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT    NOT NULL UNIQUE CHECK (length(trim(title)) > 0)
);

-- 3. Таблица объявлений
CREATE TABLE ads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL,
    category_id INTEGER NOT NULL,
    title       TEXT    NOT NULL CHECK (length(trim(title)) > 0),
    price       INTEGER NOT NULL CHECK (typeof(price) = 'integer' AND price >= 0),
    status      TEXT    NOT NULL DEFAULT 'продается'
                        CHECK (status IN ('продается', 'продано')),

    FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT
);

-- Индексы для ускорения частых запросов (лента, фильтры, профиль пользователя)
CREATE INDEX idx_ads_category_status ON ads (category_id, status);
CREATE INDEX idx_ads_status_price    ON ads (status, price);
CREATE INDEX idx_ads_user_id         ON ads (user_id);
