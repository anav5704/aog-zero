# run frontend

```
cd frontend
npm install
npm run dev
```

# run backend

```
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python -m models.init_db  
python scripts/reset_database.py --yes
python scripts/seed_database.py --quick --with-readings --readings 30
uvicorn main:app --reload --reload-dir .
```