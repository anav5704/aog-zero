import os
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from typing import List

# allow running scripts from repo root
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), ".")))

from models.database import init_db, get_session, Aircraft, AircraftLog
from config import Config

engine = init_db(Config.DATABASE_URL)

app = FastAPI(title="Honeywell API")

# allow frontend dev server to reach this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def aircraft_to_dict(a: Aircraft, session) -> dict:
    # get most recent log for last flight info
    last_log: AircraftLog = (
        session.query(AircraftLog)
        .filter(AircraftLog.aircraft_id == a.id)
        .order_by(AircraftLog.date_logged.desc())
        .first()
    )

    if last_log:
        # health heuristic: less flight hours -> higher health
        hours = last_log.flight_hours or 0.0
        health = max(30, int(100 - min(70, hours / 10)))  # clamp
        last_flight = {
            "flight_number": f"LOG{last_log.id}",
            "origin": None,
            "destination": None,
            "departure_time": last_log.date_logged.isoformat(),
            "arrival_time": last_log.date_logged.isoformat(),
            "duration_minutes": None,
            "flight_hours": last_log.flight_hours,
        }
    else:
        health = 100
        last_flight = None

    return {
        "id": a.id,
        "tail_number": getattr(a, "ac_number", None),
        "model": a.model,
        "health": health,
        "last_flight": last_flight,
    }


@app.get("/aircrafts", response_model=List[dict])
def list_aircrafts():
    session = get_session(engine)
    try:
        aircrafts = session.query(Aircraft).all()
        return [aircraft_to_dict(a, session) for a in aircrafts]
    finally:
        session.close()


# alias for frontend fallback paths
@app.get("/api/aircrafts", response_model=List[dict])
def list_aircrafts_api():
    return list_aircrafts()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
