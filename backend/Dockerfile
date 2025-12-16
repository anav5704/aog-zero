FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

COPY . .

# Small helper script to wait for the PostgreSQL database to be available
RUN printf '#!/usr/bin/env python3\nimport time, sys, os\nimport psycopg2\nurl = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@db:5432/postgres")\nfor i in range(60):\n    try:\n        conn = psycopg2.connect(url)\n        conn.close()\n        print("Database available")\n        sys.exit(0)\n    except Exception as e:\n        print("Waiting for database: {}".format(e))\n        time.sleep(1)\nprint("Database not available after timeout")\nsys.exit(1)\n' > /app/wait_for_db.py && chmod +x /app/wait_for_db.py

# Entrypoint runs the wait helper before starting the app
RUN printf '#!/usr/bin/env bash\nset -e\npython /app/wait_for_db.py\nexec \"$@\"\n' > /app/entrypoint.sh && chmod +x /app/entrypoint.sh

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

EXPOSE 8000

ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
