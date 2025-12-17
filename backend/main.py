import logging
import os
import random
import sys
from datetime import datetime as dt
from datetime import timedelta
from pathlib import Path
from typing import List, Optional
from uuid import uuid4

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ===== CONFIGURE LOGGING FIRST =====
log_file = Path(__file__).parent / "aircraft_health.log"
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
    handlers=[
        logging.FileHandler(log_file, mode="w", encoding="utf-8"),
        logging.StreamHandler(sys.stdout),
    ],
)
logger = logging.getLogger(__name__)

# Suppress SQLAlchemy verbose logs
logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), ".")))

from config import Config
from models.database import (
    Aircraft,
    AircraftLog,
    AircraftPart,
    Company,
    PartSensor,
    SensorReading,
    SensorType,
    get_session,
    init_db,
)

engine = init_db(Config.DATABASE_URL)

app = FastAPI(title="Honeywell API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "https://aogzero.anav.dev",
        "https://api-aogzero.anav.dev",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== Model & Scaler Loading =====
MODEL = None
SCALER = None
SEGMENT_LENGTH = 50
MA_WINDOW = 5

SENSOR_ORDER = [
    SensorType.OIL_TEMPERATURE,
    SensorType.COMBUSTION_TEMPERATURE,
    SensorType.AMBIENT_TEMPERATURE,
    SensorType.PRESSURE,
    SensorType.RPM,
    SensorType.VIBRATION,
]

SENSOR_NAMES = ["oil_temp", "comb_temp", "amb_temp", "pressure", "rpm", "vibration"]

# Sensor value ranges (for normalization-based health calculation)
SENSOR_HEALTHY_RANGES = {
    SensorType.OIL_TEMPERATURE: {"healthy": 80, "critical": 140},
    SensorType.COMBUSTION_TEMPERATURE: {"healthy": 520, "critical": 640},
    SensorType.AMBIENT_TEMPERATURE: {"healthy": 30, "critical": 120},
    SensorType.PRESSURE: {"healthy": 55, "critical": 32},  # Lower is worse
    SensorType.RPM: {"healthy": 40000, "critical": 36000},  # Lower is worse
    SensorType.VIBRATION: {"healthy": 0.08, "critical": 0.85},
}

# Mapping from SensorType to data generator keys
SENSOR_TO_DATA_KEY = {
    SensorType.OIL_TEMPERATURE: "oil_temp",
    SensorType.COMBUSTION_TEMPERATURE: "combustion_temp",
    SensorType.AMBIENT_TEMPERATURE: "ambient_temp",
    SensorType.PRESSURE: "pressure",
    SensorType.RPM: "rpm",
    SensorType.VIBRATION: "vibration",
}


def _try_load(path_candidates):
    for p in path_candidates:
        p = Path(p)
        if p.exists():
            try:
                obj = joblib.load(p)
                logger.info(f"Loaded: {p}")
                return obj
            except Exception as exc:
                logger.warning(f"Failed to load {p}: {exc}")
    return None


_model_paths = [
    Path(__file__).parent / "linear_rul_model.pkl",
    Path(__file__).parent.parent / "ai" / "linear_rul_model.pkl",
]
_scaler_paths = [
    Path(__file__).parent / "scaler.pkl",
    Path(__file__).parent.parent / "ai" / "scaler.pkl",
]

MODEL = _try_load(_model_paths)
SCALER = _try_load(_scaler_paths)

if MODEL is None or SCALER is None:
    logger.warning("Model or scaler not found. Using sensor-based health calculation.")
else:
    logger.info("Model and scaler loaded successfully")


# ===== Synthetic Data Generator =====


def generate_apu_sensor_data(
    samples=100, degradation_percent=50, dt_seconds=1.0, seed=None
):
    """
    Generate synthetic APU sensor data at a specific degradation point.

    Args:
        samples: Number of readings to generate
        degradation_percent: 0-100, where 0=brand new, 100=end of life
        dt_seconds: Time step in seconds
        seed: Random seed (None for random)

    Returns dict with sensor arrays.
    """
    if seed is not None:
        np.random.seed(seed)

    # Convert degradation percent to life fraction
    base_life_frac = degradation_percent / 100.0

    # Time axis
    t = np.arange(samples)
    time_sec = t * dt_seconds

    # Life fraction with small progression
    life_frac = base_life_frac + (t / (samples * 1000))
    life_frac = np.clip(life_frac, 0, 1)

    # Randomized failure thresholds
    EGT_fail = 640 + np.random.normal(0, 8)
    Oil_fail = 140 + np.random.normal(0, 4)
    Vib_fail = 0.85 + np.random.normal(0, 0.05)
    Press_fail = 32 + np.random.normal(0, 2)
    Amb_fail = 120 + np.random.normal(0, 4)

    # Baselines
    EGT_base = 520
    Oil_base = 80
    Vib_base = 0.08
    Press_base = 55
    Amb_base = 30
    RPM_nom = 40000

    # Load variation
    Load = np.clip(
        0.6 + 0.15 * np.sin(2 * np.pi * t / 50) + np.random.normal(0, 0.05, samples),
        0.3,
        1.0,
    )

    # Health indicators at this degradation level
    h_hot = np.clip(1 - 0.9 * life_frac**1.6, 0, 1)
    h_oil = np.clip(1 - 0.85 * life_frac**1.5, 0, 1)
    h_bear = np.clip(1 - 0.8 * life_frac**1.8, 0, 1)
    h_ctrl = np.clip(1 - 0.75 * life_frac**1.4, 0, 1)

    # Generate sensor values based on degradation
    combustion_temp = (
        EGT_base
        + 120 * life_frac
        + 80 * life_frac**3
        + 40 * (1 - h_hot)
        + 10 * (Load - 0.5)
        + np.random.normal(0, 2, samples)
    )
    combustion_temp = np.clip(combustion_temp, 450, EGT_fail)

    oil_temp = (
        Oil_base
        + 50 * life_frac
        + 30 * life_frac**2
        + 25 * (1 - h_oil)
        + np.random.normal(0, 1.5, samples)
    )
    oil_temp = np.clip(oil_temp, 60, Oil_fail)

    vibration = (
        Vib_base
        + 0.15 * life_frac
        + 0.4 * life_frac**4
        + 0.3 * (1 - h_bear)
        + np.random.normal(0, 0.015, samples)
    )
    vibration = np.clip(vibration, 0.05, Vib_fail)

    pressure = (
        Press_base
        - 15 * life_frac
        - 10 * (1 - h_oil)
        - 6 * (1 - h_bear)
        + np.random.normal(0, 1.0, samples)
    )
    pressure = np.clip(pressure, Press_fail, 65)

    rpm = (
        RPM_nom - 3500 * life_frac**2 * (1 - h_ctrl) + np.random.normal(0, 120, samples)
    )
    rpm = np.clip(rpm, 36000, 43000)

    ambient_temp = (
        Amb_base
        + 15 * life_frac
        + 35 * life_frac**3
        + 25 * ((1 - h_hot) + (1 - h_oil))
        + 6 * (Load - 0.5)
        + np.random.normal(0, 0.3, samples)
    )
    ambient_temp = np.clip(ambient_temp, 20, Amb_fail)

    return {
        "time_sec": time_sec,
        "oil_temp": oil_temp,
        "combustion_temp": combustion_temp,
        "ambient_temp": ambient_temp,
        "pressure": pressure,
        "rpm": rpm,
        "vibration": vibration,
    }


def seed_sensor_readings_for_aircraft(
    session, aircraft_id: int, degradation_percent: int = None, num_readings: int = 100
):
    """
    Generate and insert sensor readings for an aircraft's sensors.

    Args:
        session: Database session
        aircraft_id: Aircraft ID
        degradation_percent: 0-100 degradation level (None for random 5-30%)
        num_readings: Number of readings per sensor
    """
    # Get all sensors for this aircraft
    sensors = (
        session.query(PartSensor)
        .join(AircraftPart, PartSensor.part_id == AircraftPart.id)
        .filter(AircraftPart.ac_id == aircraft_id)
        .all()
    )

    if not sensors:
        logger.warning(f"No sensors found for aircraft {aircraft_id}")
        return

    # Use random degradation if not specified (new aircraft = low degradation)
    if degradation_percent is None:
        degradation_percent = random.randint(5, 30)  # New aircraft: 5-30% degraded

    logger.info(
        f"Generating {num_readings} readings at {degradation_percent}% degradation for aircraft {aircraft_id}"
    )

    # Generate synthetic data
    data = generate_apu_sensor_data(
        samples=num_readings,
        degradation_percent=degradation_percent,
        seed=random.randint(1, 10000),
    )

    # Generate timestamps
    base_time = dt.now() - timedelta(seconds=num_readings)
    timestamps = [base_time + timedelta(seconds=int(t)) for t in data["time_sec"]]

    # Build readings for each sensor
    all_readings = []
    for sensor in sensors:
        data_key = SENSOR_TO_DATA_KEY.get(sensor.sensor_type)
        if data_key and data_key in data:
            values = data[data_key]
            for idx in range(num_readings):
                all_readings.append(
                    {
                        "sensor_id": sensor.id,
                        "value": float(values[idx]),
                        "timestamp": timestamps[idx],
                    }
                )

    # Bulk insert readings
    if all_readings:
        session.bulk_insert_mappings(SensorReading, all_readings)
        session.commit()
        logger.info(
            f"Inserted {len(all_readings)} sensor readings for aircraft {aircraft_id}"
        )


# ===== Health Calculation Functions =====


def moving_average_filter(signal, window_size=MA_WINDOW):
    return (
        pd.Series(signal)
        .rolling(window=window_size, center=True)
        .mean()
        .bfill()
        .ffill()
        .values
    )


def extract_features_single_segment(data):
    """Extract 15 statistical features from sensor data."""
    data = np.asarray(data).flatten()

    if len(data) < SEGMENT_LENGTH:
        data = np.pad(data, (0, SEGMENT_LENGTH - len(data)), mode="edge")
    else:
        data = data[-SEGMENT_LENGTH:]

    data = data.reshape(1, -1)

    features = []
    features.append(data.mean())  # mean
    features.append(data.std())  # std
    features.append(data.min())  # min
    features.append(data.max())  # max
    features.append(np.sqrt((data**2).mean()))  # rms
    features.append(float(pd.DataFrame(data).kurtosis(axis=1).iloc[0]))  # kurtosis
    features.append(float(pd.DataFrame(data).skew(axis=1).iloc[0]))  # skew
    features.append(np.ptp(data))  # ptp
    features.append(np.median(data))  # median
    q25 = np.percentile(data, 25)
    q75 = np.percentile(data, 75)
    features.append(q25)  # q25
    features.append(q75)  # q75
    features.append(q75 - q25)  # iqr
    features.append(data.max() / (data.min() + 1e-6))  # max_min_ratio
    features.append(data.std() / (data.mean() + 1e-6))  # std_mean_ratio
    features.append(np.sqrt((data**2).mean()) / (data.mean() + 1e-6))  # rms_mean_ratio

    return np.array(features)


def get_all_sensor_readings(session, aircraft: Aircraft):
    """Get all sensor readings for an aircraft."""
    sensors_dict = {}
    sensors_query = (
        session.query(PartSensor)
        .join(AircraftPart, PartSensor.part_id == AircraftPart.id)
        .filter(AircraftPart.ac_id == aircraft.id)
        .all()
    )

    for sensor in sensors_query:
        if sensor.sensor_type in SENSOR_ORDER:
            readings = (
                session.query(SensorReading)
                .filter(SensorReading.sensor_id == sensor.id)
                .order_by(SensorReading.timestamp.asc())
                .all()
            )
            if readings:
                values = [float(r.value) for r in readings]
                sensors_dict[sensor.sensor_type] = values

    return sensors_dict


def compute_health_from_sensors(sensors_dict) -> int:
    """
    Compute health directly from sensor values using physical thresholds.

    Returns health as 0-100 integer.
    """
    if not sensors_dict:
        return None

    health_scores = []

    for sensor_type, values in sensors_dict.items():
        if sensor_type not in SENSOR_HEALTHY_RANGES:
            continue

        ranges = SENSOR_HEALTHY_RANGES[sensor_type]
        healthy = ranges["healthy"]
        critical = ranges["critical"]

        # Use the mean of last 50 readings
        recent_values = (
            values[-SEGMENT_LENGTH:] if len(values) >= SEGMENT_LENGTH else values
        )
        current_value = np.mean(recent_values)

        # Calculate health for this sensor (0-100)
        if sensor_type in [SensorType.PRESSURE, SensorType.RPM]:
            # Lower values = worse health
            if current_value >= healthy:
                sensor_health = 100
            elif current_value <= critical:
                sensor_health = 0
            else:
                sensor_health = (
                    (current_value - critical) / (healthy - critical)
                ) * 100
        else:
            # Higher values = worse health
            if current_value <= healthy:
                sensor_health = 100
            elif current_value >= critical:
                sensor_health = 0
            else:
                sensor_health = (
                    (critical - current_value) / (critical - healthy)
                ) * 100

        health_scores.append(max(0, min(100, sensor_health)))

    if not health_scores:
        return None

    return int(np.mean(health_scores))


def compute_health_from_model(session, aircraft: Aircraft) -> Optional[int]:
    """
    Compute health using sensor-based calculation.
    """
    sensors_dict = get_all_sensor_readings(session, aircraft)

    logger.info(f"\n{'=' * 80}")
    logger.info(f"AIRCRAFT {aircraft.id} ({aircraft.ac_number}) - Health Computation")
    logger.info(f"{'=' * 80}")

    if not sensors_dict or len(sensors_dict) < 6:
        logger.warning(f"Missing sensors. Have {len(sensors_dict)}/6")
        return None

    # Log sensor data
    for sensor_type, name in zip(SENSOR_ORDER, SENSOR_NAMES):
        if sensor_type in sensors_dict:
            data = sensors_dict[sensor_type]
            recent = data[-SEGMENT_LENGTH:] if len(data) >= SEGMENT_LENGTH else data
            logger.info(
                f"  {name:20s}: {len(data)} readings, recent_mean={np.mean(recent):.2f}"
            )

    health = compute_health_from_sensors(sensors_dict)

    logger.info(f"\n  HEALTH SCORE: {health}%")
    logger.info(f"{'=' * 80}\n")

    return health


def get_total_flight_hours(session, aircraft_id: int) -> float:
    """Get total flight hours for an aircraft from logs."""
    latest_log = (
        session.query(AircraftLog)
        .filter(AircraftLog.aircraft_id == aircraft_id)
        .order_by(AircraftLog.date_logged.desc())
        .first()
    )
    return latest_log.flight_hours if latest_log else 0.0


def aircraft_to_dict(a: Aircraft, session) -> dict:
    last_log: AircraftLog = (
        session.query(AircraftLog)
        .filter(AircraftLog.aircraft_id == a.id)
        .order_by(AircraftLog.date_logged.desc())
        .first()
    )

    flight_hours = 0.0
    if last_log:
        flight_hours = last_log.flight_hours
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
        last_flight = None

    health = compute_health_from_model(session, a)
    
    # Calculate maintenance schedule based on health and flight hours
    maintenance_schedule = calculate_maintenance_schedule(health, flight_hours)

    return {
        "id": a.id,
        "tail_number": getattr(a, "ac_number", None),
        "model": a.model,
        "health": health,
        "last_flight": last_flight,
        "maintenance_schedule": maintenance_schedule,
    }


# ===== Pydantic Models =====


class AircraftCreate(BaseModel):
    tail_number: str
    model: Optional[str] = None
    company_id: Optional[int] = None
    company_name: Optional[str] = None
    generate_sensors: bool = True
    degradation_percent: Optional[int] = None  # 0-100, None for random (5-30%)
    num_readings: int = 100  # Number of sensor readings to generate


class LogCreate(BaseModel):
    flight_hours: float
    date_logged: Optional[str] = None


# ===== Aircraft Endpoints =====


@app.get("/aircrafts", response_model=List[dict])
def list_aircrafts():
    session = get_session(engine)
    try:
        aircrafts = session.query(Aircraft).all()
        result = [aircraft_to_dict(a, session) for a in aircrafts]
        return result
    finally:
        session.close()


@app.get("/api/aircrafts", response_model=List[dict])
def list_aircrafts_api():
    return list_aircrafts()


@app.post("/aircrafts", status_code=201)
def create_aircraft(payload: AircraftCreate):
    """
    Create a new aircraft with auto-generated sensors and readings.

    - generate_sensors: If true, creates APU with 6 sensor types
    - degradation_percent: 0-100 (0=new, 100=end of life). None for random 5-30%
    - num_readings: Number of sensor readings to generate (default: 100)
    """
    session = get_session(engine)
    try:
        tail_number = (payload.tail_number or "").strip().upper()
        if not tail_number:
            raise HTTPException(status_code=400, detail="tail_number is required")

        existing = (
            session.query(Aircraft)
            .filter(Aircraft.ac_number.ilike(tail_number))
            .first()
        )
        if existing:
            raise HTTPException(status_code=409, detail="Aircraft already exists")

        # Get or create company
        company = None
        if payload.company_id:
            company = (
                session.query(Company).filter(Company.id == payload.company_id).first()
            )
            if not company:
                raise HTTPException(status_code=404, detail="Company not found")
        else:
            company = session.query(Company).order_by(Company.id.asc()).first()
            if not company:
                company = Company(
                    company_name=payload.company_name or "Demo Airline",
                )
                session.add(company)
                session.flush()

        # Create aircraft
        new_aircraft = Aircraft(
            company_id=company.id,
            model=payload.model or "New Aircraft",
            ac_number=tail_number,
        )
        session.add(new_aircraft)
        session.flush()

        logger.info(f"Created aircraft {tail_number} (ID: {new_aircraft.id})")

        if payload.generate_sensors:
            # Create APU part
            part = AircraftPart(
                ac_id=new_aircraft.id,
                serial_number=f"APU-{uuid4().hex[:8].upper()}",
            )
            session.add(part)
            session.flush()

            # Create all 6 sensor types
            default_sensor_types = [
                SensorType.OIL_TEMPERATURE,
                SensorType.COMBUSTION_TEMPERATURE,
                SensorType.AMBIENT_TEMPERATURE,
                SensorType.PRESSURE,
                SensorType.RPM,
                SensorType.VIBRATION,
            ]
            for sensor_type in default_sensor_types:
                sensor = PartSensor(part_id=part.id, sensor_type=sensor_type)
                session.add(sensor)

            session.flush()

            # Generate and insert sensor readings
            seed_sensor_readings_for_aircraft(
                session=session,
                aircraft_id=new_aircraft.id,
                degradation_percent=payload.degradation_percent,
                num_readings=payload.num_readings,
            )

        # Create initial flight log
        log = AircraftLog(
            aircraft_id=new_aircraft.id,
            flight_hours=random.uniform(10, 100),
            date_logged=dt.now() - timedelta(hours=random.randint(1, 24)),
        )
        session.add(log)

        session.commit()
        session.refresh(new_aircraft)

        return aircraft_to_dict(new_aircraft, session)
    finally:
        session.close()


@app.post("/api/aircrafts", status_code=201)
def create_aircraft_api(payload: AircraftCreate):
    return create_aircraft(payload)


# ===== Sensor Endpoints =====


@app.get("/aircrafts/{aircraft_id}/sensors")
def get_aircraft_sensors(aircraft_id: int):
    """Get all APUs and their sensor data for a specific aircraft"""
    session = get_session(engine)
    try:
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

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
            sensors = (
                session.query(PartSensor).filter(PartSensor.part_id == part.id).all()
            )

            for sensor in sensors:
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
    return get_aircraft_sensors(aircraft_id)


# ===== Log Endpoints =====


@app.get("/aircrafts/{aircraft_id}/logs")
def get_aircraft_logs(aircraft_id: int):
    """Get all flight logs for a specific aircraft"""
    session = get_session(engine)
    try:
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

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
    return get_aircraft_logs(aircraft_id)


@app.post("/aircrafts/{aircraft_id}/logs")
def create_aircraft_log(aircraft_id: int, log_data: LogCreate):
    """Create a new flight log for a specific aircraft"""
    session = get_session(engine)
    try:
        aircraft = session.query(Aircraft).filter(Aircraft.id == aircraft_id).first()
        if not aircraft:
            raise HTTPException(status_code=404, detail="Aircraft not found")

        if log_data.date_logged:
            try:
                date_logged = dt.fromisoformat(
                    log_data.date_logged.replace("Z", "+00:00")
                )
            except ValueError:
                date_logged = dt.utcnow()
        else:
            date_logged = dt.utcnow()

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
            "date_logged": new_log.date_logged.isoformat()
            if new_log.date_logged
            else None,
        }
    finally:
        session.close()


@app.post("/api/aircrafts/{aircraft_id}/logs")
def create_aircraft_log_api(aircraft_id: int, log_data: LogCreate):
    return create_aircraft_log(aircraft_id, log_data)


# ===== MAINTENANCE SCHEDULING RULES =====
# Dynamic rule-based system for recommending days until maintenance based on health score

# Base configuration for priority levels
PRIORITY_CONFIG = {
    "CRITICAL": {"color": "red", "max_days": 0, "min_health": 0, "max_health": 20},
    "URGENT": {"color": "orange", "max_days": 7, "min_health": 20, "max_health": 40},
    "WARNING": {"color": "yellow", "max_days": 30, "min_health": 40, "max_health": 60},
    "MONITOR": {"color": "blue", "max_days": 60, "min_health": 60, "max_health": 80},
    "NORMAL": {"color": "green", "max_days": 90, "min_health": 80, "max_health": 100},
}

# Action messages for each priority
PRIORITY_ACTIONS = {
    "CRITICAL": "Ground aircraft immediately. Perform emergency inspection.",
    "URGENT": "Schedule maintenance urgently. Limit flight operations.",
    "WARNING": "Schedule maintenance soon. Monitor closely.",
    "MONITOR": "Routine maintenance recommended. Continue monitoring.",
    "NORMAL": "Aircraft healthy. Standard maintenance schedule applies.",
}


def calculate_dynamic_days(health: int) -> tuple[int, str, str]:
    """
    Calculate days until maintenance dynamically based on exact health percentage.
    
    Uses linear interpolation within each priority band to differentiate
    between aircraft with similar but different health scores.
    
    Args:
        health: Health score 0-100
    
    Returns:
        Tuple of (days_until_maintenance, priority, color)
    """
    if health is None:
        return (None, "UNKNOWN", "gray")
    
    # Clamp health to valid range
    health = max(0, min(100, health))
    
    # Dynamic calculation based on health percentage
    # Formula: days = health * scaling_factor
    # This ensures lower health = fewer days, with smooth gradients
    
    if health <= 20:
        # CRITICAL: 0-20% health -> 0-1 days (essentially immediate)
        # Linear: 0% = 0 days, 20% = 1 day
        days = int(health / 20)  # 0 or 1
        priority = "CRITICAL"
        color = "red"
        
    elif health <= 40:
        # URGENT: 21-40% health -> 1-7 days
        # Linear interpolation: 21% = 1 day, 40% = 7 days
        normalized = (health - 20) / 20  # 0.0 to 1.0
        days = 1 + int(normalized * 6)  # 1 to 7
        priority = "URGENT"
        color = "orange"
        
    elif health <= 60:
        # WARNING: 41-60% health -> 7-30 days
        # Linear interpolation: 41% = 7 days, 60% = 30 days
        normalized = (health - 40) / 20  # 0.0 to 1.0
        days = 7 + int(normalized * 23)  # 7 to 30
        priority = "WARNING"
        color = "yellow"
        
    elif health <= 80:
        # MONITOR: 61-80% health -> 30-60 days
        # Linear interpolation: 61% = 30 days, 80% = 60 days
        normalized = (health - 60) / 20  # 0.0 to 1.0
        days = 30 + int(normalized * 30)  # 30 to 60
        priority = "MONITOR"
        color = "blue"
        
    else:
        # NORMAL: 81-100% health -> 60-90 days
        # Linear interpolation: 81% = 60 days, 100% = 90 days
        normalized = (health - 80) / 20  # 0.0 to 1.0
        days = 60 + int(normalized * 30)  # 60 to 90
        priority = "NORMAL"
        color = "green"
    
    return (days, priority, color)


def calculate_maintenance_schedule(health: int, flight_hours: float = None) -> dict:
    """
    Calculate maintenance schedule based on health score using dynamic calculation.
    
    Provides granular days-until-maintenance based on exact health percentage,
    allowing proper prioritization of aircraft with similar health scores.
    
    Args:
        health: Health score 0-100
        flight_hours: Optional cumulative flight hours for additional context
    
    Returns:
        dict with maintenance recommendation details
    """
    if health is None:
        return {
            "days_until_maintenance": None,
            "priority": "UNKNOWN",
            "action": "Unable to calculate health. Manual inspection required.",
            "color": "gray",
            "health_status": "unknown",
            "scheduled_date": None,
            "urgency_score": None,
        }
    
    # Get dynamic days calculation
    days, priority, color = calculate_dynamic_days(health)
    
    # Calculate urgency score (0-100, higher = more urgent)
    # Inverse of health, so lower health = higher urgency
    urgency_score = 100 - health
    
    # Get action message
    action = PRIORITY_ACTIONS.get(priority, "Maintenance recommended.")
    
    # Determine health status string
    health_status = priority.lower()
    
    # Calculate scheduled maintenance date
    scheduled_date = (dt.now() + timedelta(days=days)).isoformat() if days is not None else None
    
    # Adjust based on flight hours if provided (high flight hours = more urgent)
    adjusted_days = days
    flight_hours_factor = 1.0
    flight_hours_adjustment_reason = None
    
    if flight_hours is not None and days is not None:
        if flight_hours > 5000:
            flight_hours_factor = 0.7  # 30% reduction in days
            flight_hours_adjustment_reason = "High flight hours (>5000) - 30% reduction"
        elif flight_hours > 3000:
            flight_hours_factor = 0.85  # 15% reduction
            flight_hours_adjustment_reason = "Elevated flight hours (>3000) - 15% reduction"
        elif flight_hours > 1000:
            flight_hours_factor = 0.95  # 5% reduction
            flight_hours_adjustment_reason = "Moderate flight hours (>1000) - 5% reduction"
        
        adjusted_days = max(0, int(days * flight_hours_factor))
        
        # Recalculate scheduled date with adjustment
        scheduled_date = (dt.now() + timedelta(days=adjusted_days)).isoformat()
        
        # Increase urgency score based on flight hours
        if flight_hours > 3000:
            urgency_score = min(100, urgency_score + 10)
    
    return {
        "health_score": health,
        "health_status": health_status,
        "days_until_maintenance": adjusted_days,
        "original_days": days,
        "flight_hours": flight_hours,
        "flight_hours_factor": round(flight_hours_factor, 2) if flight_hours else None,
        "flight_hours_adjustment_reason": flight_hours_adjustment_reason,
        "priority": priority,
        "urgency_score": urgency_score,
        "action": action,
        "color": color,
        "scheduled_date": scheduled_date,
    }


def get_fleet_maintenance_summary(aircrafts_data: List[dict]) -> dict:
    """
    Generate fleet-wide maintenance summary with dynamic prioritization.
    
    Aircraft are sorted by urgency_score (descending) so most critical
    aircraft appear first, even within the same priority band.
    
    Args:
        aircrafts_data: List of aircraft dictionaries with health scores
    
    Returns:
        dict with fleet maintenance statistics
    """
    total = len(aircrafts_data)
    if total == 0:
        return {
            "total_aircraft": 0,
            "critical_count": 0,
            "urgent_count": 0,
            "warning_count": 0,
            "monitor_count": 0,
            "healthy_count": 0,
            "grounded_aircraft": [],
            "upcoming_maintenance": [],
            "fleet_health_average": 0,
        }
    
    critical = []
    urgent = []
    warning = []
    monitor = []
    healthy = []
    
    for ac in aircrafts_data:
        health = ac.get("health")
        maintenance = ac.get("maintenance_schedule", {})
        
        if health is None:
            continue
        
        ac_summary = {
            "id": ac.get("id"),
            "tail_number": ac.get("tail_number"),
            "model": ac.get("model"),
            "health": health,
            "days_until_maintenance": maintenance.get("days_until_maintenance"),
            "urgency_score": maintenance.get("urgency_score", 100 - health),
            "priority": maintenance.get("priority"),
            "scheduled_date": maintenance.get("scheduled_date"),
            "action": maintenance.get("action"),
        }
        
        if health <= 20:
            critical.append(ac_summary)
        elif health <= 40:
            urgent.append(ac_summary)
        elif health <= 60:
            warning.append(ac_summary)
        elif health <= 80:
            monitor.append(ac_summary)
        else:
            healthy.append(ac_summary)
    
    # Sort each category by urgency_score (descending) - most urgent first
    critical.sort(key=lambda x: x["urgency_score"], reverse=True)
    urgent.sort(key=lambda x: x["urgency_score"], reverse=True)
    warning.sort(key=lambda x: x["urgency_score"], reverse=True)
    monitor.sort(key=lambda x: x["urgency_score"], reverse=True)
    healthy.sort(key=lambda x: x["urgency_score"], reverse=True)
    
    # Combine all aircraft needing attention, sorted by urgency
    all_needing_maintenance = critical + urgent + warning + monitor
    all_needing_maintenance.sort(key=lambda x: x["urgency_score"], reverse=True)
    
    # Calculate fleet health average
    health_values = [ac.get("health", 0) for ac in aircrafts_data if ac.get("health") is not None]
    fleet_health_average = round(sum(health_values) / max(1, len(health_values)), 1)
    
    return {
        "total_aircraft": total,
        "critical_count": len(critical),
        "urgent_count": len(urgent),
        "warning_count": len(warning),
        "monitor_count": len(monitor),
        "healthy_count": len(healthy),
        "grounded_aircraft": critical,  # Aircraft that should be grounded
        "urgent_maintenance": urgent,  # Aircraft needing urgent maintenance
        "upcoming_maintenance": all_needing_maintenance[:10],  # Top 10 by urgency
        "fleet_health_average": fleet_health_average,
        "maintenance_queue": all_needing_maintenance,  # Full prioritized queue
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
