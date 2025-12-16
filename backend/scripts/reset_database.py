import os
import sys
import argparse

# ensure backend (project root) is on sys.path so "import models" works when running this script directly
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import create_engine
from models.database import Base
from config import Config

def reset_db(database_url: str, echo: bool = True):
    engine = create_engine(database_url, echo=echo)
    print("Dropping all tables...")
    Base.metadata.drop_all(engine)
    print("Creating tables...")
    Base.metadata.create_all(engine)
    print("Reset complete.")

def main():
    parser = argparse.ArgumentParser(description="Reset the database schema (DROP and CREATE all tables).")
    parser.add_argument("--yes", action="store_true", help="Skip confirmation prompt")
    parser.add_argument("--no-echo", action="store_true", help="Do not echo SQL statements")
    args = parser.parse_args()

    db_url = Config.DATABASE_URL
    print(f"Target database: {db_url}")
    if not args.yes:
        confirm = input("WARNING: This will DROP ALL TABLES in the target database. Type 'yes' to continue: ")
        if confirm.strip().lower() != "yes":
            print("Aborted.")
            sys.exit(0)

    try:
        reset_db(db_url, echo=not args.no_echo)
    except Exception as e:
        print(f"Error resetting database: {e}")
        raise

if __name__ == "__main__":
    main()