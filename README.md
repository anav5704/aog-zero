# Honeywell APU Health Monitoring System

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3001 with your browser to see the result.

## Run Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m models.init_db
python scripts/seed_database.py --yes
uvicorn main:app --reload --reload-dir .
```

```

