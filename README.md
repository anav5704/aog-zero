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
python scripts/reset_database_py --yes
python scripts/seed_database.py --yes
python seed_apu_data.py
uvicorn main:app --reload --reload-dir .
```

```

