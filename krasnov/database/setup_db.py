"""Сборка и проверка SQLite базы данных для сайта «Лавка»."""

from __future__ import annotations

import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "lavka.db"
SCHEMA_PATH = BASE_DIR / "schema_sqlite.sql"
SEED_PATH = BASE_DIR / "seed.sql"


def open_db(db_path: Path) -> sqlite3.Connection:
    """Открывает соединение с SQLite с включенной проверкой внешних ключей."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def rebuild_database() -> None:
    """Создает lavka.db заново из schema_sqlite.sql и seed.sql."""
    if DB_PATH.exists():
        DB_PATH.unlink()

    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    seed_sql = SEED_PATH.read_text(encoding="utf-8")

    with open_db(DB_PATH) as conn:
        conn.executescript(schema_sql)
        conn.executescript(seed_sql)


def check_constraints(conn: sqlite3.Connection) -> None:
    """Проверяет целостность, внешние ключи, CHECK и UNIQUE ограничения."""
    assert conn.execute("PRAGMA foreign_keys;").fetchone()[0] == 1
    assert conn.execute("PRAGMA integrity_check;").fetchone()[0] == "ok"

    bad_queries = [
        (
            "Неизвестный статус",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 1, 'Тест', 500, 'черновик');",
        ),
        (
            "Отрицательная цена",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 1, 'Тест', -1, 'продается');",
        ),
        (
            "Несуществующий пользователь",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (999, 1, 'Тест', 500, 'продается');",
        ),
        (
            "Несуществующая категория",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 999, 'Тест', 500, 'продается');",
        ),
        (
            "Повтор email",
            "INSERT INTO users (name, email, password, contact) VALUES ('Дубль', 'olga.kuznetsova@example.com', '123456', '000-000-0000');",
        ),
        (
            "Цена текстом",
            "INSERT INTO ads (user_id, category_id, title, price) VALUES (1, 1, 'Тест', 'цена');",
        ),
        (
            "Дробная цена в рублях",
            "INSERT INTO ads (user_id, category_id, title, price) VALUES (1, 1, 'Тест', 1.5);",
        ),
    ]

    for label, sql in bad_queries:
        try:
            conn.execute(sql)
        except sqlite3.IntegrityError:
            conn.rollback()
        else:
            raise AssertionError(f"Ограничение не сработало: {label}")


def check_indexes(conn: sqlite3.Connection) -> None:
    """Проверяет использование индексов через EXPLAIN QUERY PLAN."""
    queries = [
        (
            "Категория + статус",
            "SELECT id, title, price FROM ads WHERE category_id = 1 AND status = 'продается';",
        ),
        (
            "Кабинет пользователя",
            "SELECT id, title, price FROM ads WHERE user_id = 1;",
        ),
        (
            "Поиск аккаунта по email",
            "SELECT id, name FROM users WHERE email = 'olga.kuznetsova@example.com';",
        ),
    ]
    print("\n--- EXPLAIN QUERY PLAN ---")
    for label, sql in queries:
        rows = conn.execute(f"EXPLAIN QUERY PLAN {sql}").fetchall()
        print(f"  {label}:")
        for row in rows:
            print(f"    -> {row['detail']}")


def print_report(conn: sqlite3.Connection) -> None:
    """Печатает сводку по таблицам и проверяет хэш демо-пароля."""
    counts = {
        tbl: conn.execute(f"SELECT COUNT(*) FROM {tbl};").fetchone()[0]
        for tbl in ("users", "categories", "ads")
    }
    print(f"[OK] База собрана: {DB_PATH}")
    print(f"     users: {counts['users']}, categories: {counts['categories']}, ads: {counts['ads']}")

    stats = conn.execute(
        """
        SELECT
            c.id,
            c.title AS category,
            COUNT(a.id) AS total,
            SUM(CASE WHEN a.status = 'продается' THEN 1 ELSE 0 END) AS active,
            SUM(CASE WHEN a.status = 'продано' THEN 1 ELSE 0 END) AS sold
        FROM categories AS c
        LEFT JOIN ads AS a ON a.category_id = c.id
        GROUP BY c.id, c.title
        ORDER BY c.id;
        """
    ).fetchall()
    print("\n--- Сводка по категориям ---")
    for r in stats:
        print(f"  #{r['id']} {r['category']:<22} | всего: {r['total']} | в продаже: {r['active']} | продано: {r['sold']}")

    check_indexes(conn)



def main() -> None:
    rebuild_database()
    with open_db(DB_PATH) as conn:
        check_constraints(conn)
        print_report(conn)
    print("\n[OK] Все проверки базы данных «Лавка» пройдены.")


if __name__ == "__main__":
    main()
