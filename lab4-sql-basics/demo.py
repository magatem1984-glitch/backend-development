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
