-- Схема базы данных для сайта «Лавка» (SQLite 3)
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS ads;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- 1. Пользователи (зарегистрированные продавцы)
CREATE TABLE users (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT    NOT NULL CHECK (length(trim(name)) > 0),
    email    TEXT    NOT NULL UNIQUE CHECK (instr(email, '@') > 1),
    password TEXT    NOT NULL CHECK (length(password) >= 6),
    contact  TEXT    NOT NULL CHECK (length(trim(contact)) >= 5)
);

-- 2. Категории товаров
CREATE TABLE categories (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT    NOT NULL UNIQUE CHECK (length(trim(title)) > 0)
);

-- 3. Объявления о продаже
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

-- Индексы для фильтрации каталога и личного кабинета
CREATE INDEX idx_ads_category_status ON ads (category_id, status);
CREATE INDEX idx_ads_status_price    ON ads (status, price);
CREATE INDEX idx_ads_user_id         ON ads (user_id);
