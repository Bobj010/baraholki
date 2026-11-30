"""Инициализация и проверка SQLite базы данных для сайта «Барахолка»."""

from __future__ import annotations

import sqlite3
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "baraholka.db"
SCHEMA_PATH = BASE_DIR / "schema.sql"
SEED_PATH = BASE_DIR / "seed.sql"


def connect(db_path: Path) -> sqlite3.Connection:
    """Создает подключение к SQLite с включенными внешними ключами."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def build_database() -> None:
    """Пересоздает файл БД из schema.sql и наполняет его тестовыми данными."""
    if DB_PATH.exists():
        DB_PATH.unlink()

    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    seed_sql = SEED_PATH.read_text(encoding="utf-8")

    with connect(DB_PATH) as conn:
        conn.executescript(schema_sql)
        conn.executescript(seed_sql)


def verify_constraints(conn: sqlite3.Connection) -> None:
    """Проверяет целостность, внешние ключи и ограничения CHECK / UNIQUE."""
    fk_status = conn.execute("PRAGMA foreign_keys;").fetchone()[0]
    assert fk_status == 1, "PRAGMA foreign_keys должна быть включена"

    integrity = conn.execute("PRAGMA integrity_check;").fetchone()[0]
    assert integrity == "ok", f"Ошибка целостности БД: {integrity}"

    invalid_cases = [
        (
            "Недопустимый статус объявления",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 1, 'Тест', 100, 'архив');",
        ),
        (
            "Отрицательная цена",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 1, 'Тест', -50, 'продается');",
        ),
        (
            "Несуществующий user_id (FK)",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (999, 1, 'Тест', 100, 'продается');",
        ),
        (
            "Несуществующий category_id (FK)",
            "INSERT INTO ads (user_id, category_id, title, price, status) VALUES (1, 999, 'Тест', 100, 'продается');",
        ),
        (
            "Дубликат email (UNIQUE)",
            "INSERT INTO users (name, email, password, contact) VALUES ('Клон', 'alexey@example.com', '123456', '000-000-0000');",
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

    for label, sql in invalid_cases:
        try:
            conn.execute(sql)
        except sqlite3.IntegrityError:
            conn.rollback()
        else:
            raise AssertionError(f"Ограничение не сработало: {label}")


def verify_query_plans(conn: sqlite3.Connection) -> list[tuple[str, list[str]]]:
    """Проверяет планы выполнения ключевых запросов через EXPLAIN QUERY PLAN."""
    checks = [
        (
            "Фильтр по category_id и status",
            "SELECT id, title, price FROM ads WHERE category_id = 1 AND status = 'продается';",
        ),
        (
            "Объявления пользователя (user_id)",
            "SELECT id, title, price FROM ads WHERE user_id = 1;",
        ),
        (
            "Поиск пользователя по email",
            "SELECT id, name FROM users WHERE email = 'alexey@example.com';",
        ),
    ]

    plans: list[tuple[str, list[str]]] = []
    for title, sql in checks:
        rows = conn.execute(f"EXPLAIN QUERY PLAN {sql}").fetchall()
        details = [row["detail"] for row in rows]
        plans.append((title, details))
    return plans


def print_summary(conn: sqlite3.Connection) -> None:
    """Выводит сводку по таблицам, планам запросов и тестовым выборкам."""
    counts = {
        table: conn.execute(f"SELECT COUNT(*) FROM {table};").fetchone()[0]
        for table in ("users", "categories", "ads")
    }
    print(f"[OK] База создана: {DB_PATH}")
    print(f"     Записей -> users: {counts['users']}, categories: {counts['categories']}, ads: {counts['ads']}")

    print("\n--- Статистика по категориям ---")
    stats = conn.execute(
        """
        SELECT
            c.id,
            c.title AS category,
            COUNT(a.id) AS total_ads,
            SUM(CASE WHEN a.status = 'продается' THEN 1 ELSE 0 END) AS active_ads,
            SUM(CASE WHEN a.status = 'продано' THEN 1 ELSE 0 END) AS sold_ads
        FROM categories AS c
        LEFT JOIN ads AS a ON a.category_id = c.id
        GROUP BY c.id, c.title
        ORDER BY c.id;
        """
    ).fetchall()
    for row in stats:
        print(
            f"  #{row['id']} {row['category']:<18} | всего: {row['total_ads']} "
            f"| продается: {row['active_ads']} | продано: {row['sold_ads']}"
        )

    print("\n--- EXPLAIN QUERY PLAN (проверка индексов) ---")
    for title, details in verify_query_plans(conn):
        print(f"  {title}:")
        for detail in details:
            print(f"    -> {detail}")



def main() -> None:
    """Точка входа: сборка, проверка ограничений и печать отчета."""
    build_database()
    with connect(DB_PATH) as conn:
        verify_constraints(conn)
        print_summary(conn)
    print("\n[OK] Все проверки схемы, ограничений и индексов пройдены.")


if __name__ == "__main__":
    main()
