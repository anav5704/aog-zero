from models.database import init_db, get_session
from config import Config

if __name__ == "__main__":
    print("Initializing database...")
    engine = init_db(Config.DATABASE_URL)
    print("Database initialized successfully.")