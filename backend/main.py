import os
import sys
from typing import List

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

# allow running scripts from repo root
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), ".")))

from config import Config
from models.database import (
    Aircraft,
    AircraftLog,
    AircraftPart,
    PartSensor,
    SensorReading,
    get_session,
    init_db,
)

engine = init_db(Config.DATABASE_URL)

app = FastAPI(title="Honeywell API")

# allow frontend dev server to reach this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3001",
        "http://127.0.0.1:3001",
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
        health = max(30, int(100 - min(20, hours / 10)))  # clamp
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


@app.get("/aircrafts/{aircraft_id}/sensors")
def get_aircraft_sensors(aircraft_id: int):
    """Get all APUs and their sensor data for a specific aircraft"""
    session = get_session(engine)
    try:
        # Check if aircraft exists
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

        # Get all parts (APUs) for this aircraft
        parts = (
            session.query(AircraftPart).filter(AircraftPart.ac_id == aircraft_id).all()
        )

        result = {
            "aircraft_id": aircraft_id,
            "tail_number": getattr(aircraft, "ac_number", None),
            "model": aircraft.model,
            "apus": [],
        }

        for part in parts:
            apu_data = {
                "id": part.id,
                "serial_number": part.serial_number,
                "sensors": [],
            }

            # Get all sensors for this part
            sensors = (
                session.query(PartSensor).filter(PartSensor.part_id == part.id).all()
            )

            for sensor in sensors:
                # Get all readings for this sensor
                readings = (
                    session.query(SensorReading)
                    .filter(SensorReading.sensor_id == sensor.id)
                    .order_by(SensorReading.timestamp.asc())
                    .all()
                )

                sensor_data = {
                    "id": sensor.id,
                    "type": sensor.sensor_type.value
                    if sensor.sensor_type
                    else "unknown",
                    "readings": [
                        {
                            "timestamp": r.timestamp.isoformat()
                            if r.timestamp
                            else None,
                            "value": r.value,
                        }
                        for r in readings
                    ],
                }
                apu_data["sensors"].append(sensor_data)

            result["apus"].append(apu_data)

        return result
    finally:
        session.close()


@app.get("/api/aircrafts/{aircraft_id}/sensors")
def get_aircraft_sensors_api(aircraft_id: int):
    """Alias for frontend fallback"""
    return get_aircraft_sensors(aircraft_id)


@app.get("/aircrafts/{aircraft_id}/logs")
def get_aircraft_logs(aircraft_id: int):
    """Get all flight logs for a specific aircraft"""
    session = get_session(engine)
    try:
        # Check if aircraft exists
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

        # Get all logs for this aircraft
        logs = (
            session.query(AircraftLog)
            .filter(AircraftLog.aircraft_id == aircraft_id)
            .order_by(AircraftLog.date_logged.desc())
            .all()
        )

        return {
            "aircraft_id": aircraft_id,
            "tail_number": getattr(aircraft, "ac_number", None),
            "model": aircraft.model,
            "logs": [
                {
                    "id": log.id,
                    "flight_hours": log.flight_hours,
                    "date_logged": log.date_logged.isoformat()
                    if log.date_logged
                    else None,
                }
                for log in logs
            ],
        }
    finally:
        session.close()


@app.get("/api/aircrafts/{aircraft_id}/logs")
def get_aircraft_logs_api(aircraft_id: int):
    """Alias for frontend fallback"""
    return get_aircraft_logs(aircraft_id)


from pydantic import BaseModel
from typing import Optional
from datetime import datetime as dt


class LogCreate(BaseModel):
    flight_hours: float
    date_logged: Optional[str] = None  # ISO format string


@app.post("/aircrafts/{aircraft_id}/logs")
def create_aircraft_log(aircraft_id: int, log_data: LogCreate):
    """Create a new flight log for a specific aircraft"""
    session = get_session(engine)
    try:
        # Check if aircraft exists
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

        # Parse date if provided, otherwise use current time
        if log_data.date_logged:
            try:
                date_logged = dt.fromisoformat(log_data.date_logged.replace("Z", "+00:00"))
            except ValueError:
                date_logged = dt.utcnow()
        else:
            date_logged = dt.utcnow()

        # Create the log
        new_log = AircraftLog(
            aircraft_id=aircraft_id,
            flight_hours=log_data.flight_hours,
            date_logged=date_logged,
        )
        session.add(new_log)
        session.commit()
        session.refresh(new_log)

        return {
            "id": new_log.id,
            "aircraft_id": new_log.aircraft_id,
            "flight_hours": new_log.flight_hours,
            "date_logged": new_log.date_logged.isoformat() if new_log.date_logged else None,
        }
    finally:
        session.close()


@app.post("/api/aircrafts/{aircraft_id}/logs")
def create_aircraft_log_api(aircraft_id: int, log_data: LogCreate):
    """Alias for frontend fallback"""
    return create_aircraft_log(aircraft_id, log_data)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
