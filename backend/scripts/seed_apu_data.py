"""
Database seeder to populate aircraft and APU sensor data using synthetic data generation.
Generates sensor readings at a specific degradation point.
"""
import sys
import os
import random
from pathlib import Path
from datetime import datetime, timedelta
import time

import numpy as np

# Add backend to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from config import Config
from models.database import (
    Aircraft,
    AircraftPart,
    AircraftLog,
    PartSensor,
    SensorReading,
    SensorType,
    Company,
    get_session,
    init_db,
)


def generate_apu_sensor_data_at_degradation(
    samples=1000, 
    degradation_percent=50,  # 0=new, 100=end of life
    dt=1.0, 
    seed=42
):
    """
    Generate synthetic APU sensor data at a specific degradation point.
    
    Args:
        samples: Number of readings to generate
        degradation_percent: 0-100, where 0=brand new, 100=end of life
        dt: Time step in seconds
        seed: Random seed
    
    Returns dict with sensor arrays.
    """
    np.random.seed(seed)
    
    # Convert degradation percent to life fraction
    base_life_frac = degradation_percent / 100.0
    
    # Time axis - small variation around the degradation point
    t = np.arange(samples)
    time_sec = t * dt
    
    # Life fraction with small progression during the sample window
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
        0.6 + 0.15*np.sin(2*np.pi*t/50) + np.random.normal(0, 0.05, samples),
        0.3, 1.0
    )
    
    # Health indicators at this degradation level
    h_hot = np.clip(1 - 0.9*life_frac**1.6, 0, 1)
    h_oil = np.clip(1 - 0.85*life_frac**1.5, 0, 1)
    h_bear = np.clip(1 - 0.8*life_frac**1.8, 0, 1)
    h_ctrl = np.clip(1 - 0.75*life_frac**1.4, 0, 1)
    
    # Sensors
    combustion_temp = (
        EGT_base
        + 120*life_frac
        + 80*life_frac**3
        + 40*(1 - h_hot)
        + 10*(Load - 0.5)
        + np.random.normal(0, 2, samples)
    )
    combustion_temp = np.clip(combustion_temp, 450, EGT_fail)
    
    oil_temp = (
        Oil_base
        + 50*life_frac
        + 30*life_frac**2
        + 25*(1 - h_oil)
        + np.random.normal(0, 1.5, samples)
    )
    oil_temp = np.clip(oil_temp, 60, Oil_fail)
    
    vibration = (
        Vib_base
        + 0.15*life_frac
        + 0.4*life_frac**4
        + 0.3*(1 - h_bear)
        + np.random.normal(0, 0.015, samples)
    )
    vibration = np.clip(vibration, 0.05, Vib_fail)
    
    pressure = (
        Press_base
        - 15*life_frac
        - 10*(1 - h_oil)
        - 6*(1 - h_bear)
        + np.random.normal(0, 1.0, samples)
    )
    pressure = np.clip(pressure, Press_fail, 65)
    
    rpm = (
        RPM_nom
        - 3500*life_frac**2*(1 - h_ctrl)
        + np.random.normal(0, 120, samples)
    )
    rpm = np.clip(rpm, 36000, 43000)
    
    ambient_temp = (
        Amb_base
        + 15*life_frac
        + 35*life_frac**3
        + 25*((1 - h_hot) + (1 - h_oil))
        + 6*(Load - 0.5)
        + np.random.normal(0, 0.3, samples)
    )
    ambient_temp = np.clip(ambient_temp, 20, Amb_fail)
    
    return {
        'time_sec': time_sec,
        'oil_temp': oil_temp,
        'combustion_temp': combustion_temp,
        'ambient_temp': ambient_temp,
        'pressure': pressure,
        'rpm': rpm,
        'vibration': vibration,
        'degradation_percent': degradation_percent,
    }


def create_random_logs(session, aircraft_id: int, num_logs: int = None):
    """
    Create random flight logs for an aircraft.
    
    Args:
        session: Database session
        aircraft_id: Aircraft ID
        num_logs: Number of logs to create (None for random 2-10)
    
    Returns list of created log IDs
    """
    if num_logs is None:
        num_logs = random.randint(2, 10)
    
    logs = []
    base_time = datetime.now()
    cumulative_hours = 0
    
    for i in range(num_logs):
        # Random flight hours between 1.5 and 12 hours
        flight_hours = round(random.uniform(1.5, 12.0), 2)
        cumulative_hours += flight_hours
        
        # Logs go back in time, spaced 1-7 days apart
        days_ago = random.randint(1, 7) * (i + 1)
        hours_offset = random.randint(0, 23)
        log_time = base_time - timedelta(days=days_ago, hours=hours_offset)
        
        log = AircraftLog(
            aircraft_id=aircraft_id,
            flight_hours=round(cumulative_hours, 2),
            date_logged=log_time
        )
        session.add(log)
        logs.append(log)
    
    session.commit()
    return logs


def seed_aircraft_with_degradation(session, ac_number, model, degradation_percent, seed):
    """
    Seed a single aircraft with sensor data at a specific degradation level.
    Also creates random flight logs (2-10).
    """
    NUM_SAMPLES = 1000  # Enough for feature extraction (need 50 minimum)
    
    # Generate data at specific degradation
    data = generate_apu_sensor_data_at_degradation(
        samples=NUM_SAMPLES, 
        degradation_percent=degradation_percent,
        seed=seed
    )
    
    sensor_mapping = {
        'oil_temp': SensorType.OIL_TEMPERATURE,
        'combustion_temp': SensorType.COMBUSTION_TEMPERATURE,
        'ambient_temp': SensorType.AMBIENT_TEMPERATURE,
        'pressure': SensorType.PRESSURE,
        'rpm': SensorType.RPM,
        'vibration': SensorType.VIBRATION,
    }
    
    # Check if aircraft exists
    aircraft = session.query(Aircraft).filter(Aircraft.ac_number == ac_number).first()
    
    if aircraft:
        print(f"  [OK] Aircraft {ac_number} exists (ID: {aircraft.id}), cleaning up...")
        # Clean up existing logs
        session.query(AircraftLog).filter(AircraftLog.aircraft_id == aircraft.id).delete()
        # Clean up existing parts and sensors
        parts = session.query(AircraftPart).filter(AircraftPart.ac_id == aircraft.id).all()
        for part in parts:
            sensors = session.query(PartSensor).filter(PartSensor.part_id == part.id).all()
            for sensor in sensors:
                session.query(SensorReading).filter(
                    SensorReading.sensor_id == sensor.id
                ).delete()
            session.query(PartSensor).filter(PartSensor.part_id == part.id).delete()
        session.query(AircraftPart).filter(AircraftPart.ac_id == aircraft.id).delete()
        session.commit()
    else:
        company = session.query(Company).first()
        if not company:
            company = Company(company_name="Honeywell Airlines")
            session.add(company)
            session.commit()
            session.refresh(company)
        
        aircraft = Aircraft(
            ac_number=ac_number,
            model=model,
            company_id=company.id
        )
        session.add(aircraft)
        session.commit()
        session.refresh(aircraft)
        print(f"  [OK] Created aircraft {ac_number} (ID: {aircraft.id})")
    
    # Create APU part
    apu_part = AircraftPart(
        ac_id=aircraft.id,
        serial_number=f"APU-{ac_number}"
    )
    session.add(apu_part)
    session.commit()
    session.refresh(apu_part)
    
    # Create sensors
    sensors = {}
    for data_key, sensor_type in sensor_mapping.items():
        sensor = PartSensor(
            part_id=apu_part.id,
            sensor_type=sensor_type
        )
        session.add(sensor)
        session.flush()
        sensors[data_key] = sensor
    session.commit()
    
    # Generate timestamps
    base_time = datetime.now() - timedelta(seconds=NUM_SAMPLES)
    timestamps = [base_time + timedelta(seconds=int(t)) for t in data['time_sec']]
    
    # Build all readings
    all_readings = []
    for data_key, sensor in sensors.items():
        values = data[data_key]
        for idx in range(NUM_SAMPLES):
            all_readings.append({
                'sensor_id': sensor.id,
                'value': float(values[idx]),
                'timestamp': timestamps[idx]
            })
    
    # Bulk insert sensor readings
    session.bulk_insert_mappings(SensorReading, all_readings)
    session.commit()
    
    # Create random flight logs (2-10)
    num_logs = random.randint(2, 10)
    logs = create_random_logs(session, aircraft.id, num_logs)
    
    print(f"  [OK] {ac_number}: {degradation_percent}% degradation, {len(all_readings)} readings, {len(logs)} logs")
    return aircraft


def seed_apu_data():
    """
    Seed the database with multiple aircraft at different degradation levels.
    Each aircraft gets 2-10 random flight logs.
    """
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)
    
    # Define aircraft with different degradation levels
    # Higher degradation = lower health = lower RUL prediction
    aircraft_configs = [
        {"ac_number": "N12345", "model": "Boeing 737-800", "degradation": 10, "seed": 42},   # ~90% health
        {"ac_number": "N23456", "model": "Boeing 737-800", "degradation": 25, "seed": 43},   # ~75% health
        {"ac_number": "N34567", "model": "Airbus A320", "degradation": 40, "seed": 44},      # ~60% health
        {"ac_number": "N45678", "model": "Airbus A320", "degradation": 55, "seed": 45},      # ~45% health
        {"ac_number": "N56789", "model": "Boeing 787-9", "degradation": 70, "seed": 46},     # ~30% health
        {"ac_number": "N67890", "model": "Boeing 787-9", "degradation": 85, "seed": 47},     # ~15% health
    ]
    
    try:
        print("=" * 80)
        print("SEEDING DATABASE WITH AIRCRAFT AT DIFFERENT HEALTH LEVELS")
        print("=" * 80)
        
        start_time = time.time()
        total_logs = 0
        
        for config in aircraft_configs:
            print(f"\n[AIRCRAFT] {config['ac_number']} ({config['model']}) - {100-config['degradation']}% expected health")
            aircraft = seed_aircraft_with_degradation(
                session,
                ac_number=config["ac_number"],
                model=config["model"],
                degradation_percent=config["degradation"],
                seed=config["seed"]
            )
            # Count logs for this aircraft
            log_count = session.query(AircraftLog).filter(
                AircraftLog.aircraft_id == aircraft.id
            ).count()
            total_logs += log_count
        
        elapsed = time.time() - start_time
        
        print(f"\n{'=' * 80}")
        print("SEEDING COMPLETE!")
        print(f"{'=' * 80}")
        print(f"  Total Aircraft: {len(aircraft_configs)}")
        print(f"  Total Logs:     {total_logs}")
        print(f"  Time Elapsed:   {elapsed:.2f} seconds")
        print(f"\n  Expected Health Scores (100 - degradation%):")
        for config in aircraft_configs:
            expected = 100 - config['degradation']
            status = "🟢" if expected >= 70 else "🟡" if expected >= 40 else "🔴"
            print(f"    {status} {config['ac_number']}: ~{expected}% health")
        print(f"{'=' * 80}")
        
    except Exception as e:
        session.rollback()
        print(f"\n[ERROR] {e}")
        import traceback
        traceback.print_exc()
    finally:
        session.close()


if __name__ == "__main__":
    seed_apu_data()