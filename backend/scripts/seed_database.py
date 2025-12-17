"""
Unified database seeder that creates companies, aircraft, parts, sensors, and readings.
Uses synthetic data generation for sensor readings at different degradation levels.
"""
import sys
import os
from pathlib import Path
from datetime import datetime, timedelta
import time
import argparse
import random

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


# ============================================================================
# SYNTHETIC DATA GENERATOR (from dataset_generator_sensor.ipynb)
# ============================================================================

def generate_apu_sensor_data(
    samples=1000, 
    degradation_percent=50,
    dt=1.0, 
    seed=None
):
    """
    Generate synthetic APU sensor data at a specific degradation point.
    
    Args:
        samples: Number of readings to generate
        degradation_percent: 0-100, where 0=brand new, 100=end of life
        dt: Time step in seconds
        seed: Random seed (None for random)
    
    Returns dict with sensor arrays.
    """
    if seed is not None:
        np.random.seed(seed)
    
    # Convert degradation percent to life fraction
    base_life_frac = degradation_percent / 100.0
    
    # Time axis
    t = np.arange(samples)
    time_sec = t * dt
    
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
        0.6 + 0.15*np.sin(2*np.pi*t/50) + np.random.normal(0, 0.05, samples),
        0.3, 1.0
    )
    
    # Health indicators at this degradation level
    h_hot = np.clip(1 - 0.9*life_frac**1.6, 0, 1)
    h_oil = np.clip(1 - 0.85*life_frac**1.5, 0, 1)
    h_bear = np.clip(1 - 0.8*life_frac**1.8, 0, 1)
    h_ctrl = np.clip(1 - 0.75*life_frac**1.4, 0, 1)
    
    # Generate sensor values based on degradation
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
    }


# ============================================================================
# SEEDING FUNCTIONS
# ============================================================================

SENSOR_MAPPING = {
    'oil_temp': SensorType.OIL_TEMPERATURE,
    'combustion_temp': SensorType.COMBUSTION_TEMPERATURE,
    'ambient_temp': SensorType.AMBIENT_TEMPERATURE,
    'pressure': SensorType.PRESSURE,
    'rpm': SensorType.RPM,
    'vibration': SensorType.VIBRATION,
}


def clear_database(session):
    """Clear all existing data from the database."""
    print("\n[STEP] Clearing existing data...")
    session.query(SensorReading).delete()
    session.query(PartSensor).delete()
    session.query(AircraftPart).delete()
    session.query(AircraftLog).delete()
    session.query(Aircraft).delete()
    session.query(Company).delete()
    session.commit()
    print("  [OK] Database cleared")


def create_company(session, name="Honeywell Airlines"):
    """Create a company."""
    company = Company(company_name=name)
    session.add(company)
    session.commit()
    session.refresh(company)
    print(f"  [OK] Created company: {name} (ID: {company.id})")
    return company


def create_aircraft_with_sensors(
    session, 
    company_id, 
    ac_number, 
    model, 
    degradation_percent,
    num_readings=1000,
    seed=None
):
    """
    Create an aircraft with APU part, sensors, and synthetic readings.
    
    Args:
        session: Database session
        company_id: Company ID
        ac_number: Aircraft tail number
        model: Aircraft model
        degradation_percent: 0-100, degradation level (0=new, 100=end of life)
        num_readings: Number of sensor readings to generate
        seed: Random seed for reproducibility
    
    Returns:
        Aircraft object
    """
    # Create aircraft
    aircraft = Aircraft(
        ac_number=ac_number,
        model=model,
        company_id=company_id
    )
    session.add(aircraft)
    session.commit()
    session.refresh(aircraft)
    
    # Create APU part
    apu_part = AircraftPart(
        ac_id=aircraft.id,
        serial_number=f"APU-{ac_number}-001"
    )
    session.add(apu_part)
    session.commit()
    session.refresh(apu_part)
    
    # Create sensors
    sensors = {}
    for data_key, sensor_type in SENSOR_MAPPING.items():
        sensor = PartSensor(
            part_id=apu_part.id,
            sensor_type=sensor_type
        )
        session.add(sensor)
        session.flush()
        sensors[data_key] = sensor
    session.commit()
    
    # Generate synthetic sensor data
    data = generate_apu_sensor_data(
        samples=num_readings,
        degradation_percent=degradation_percent,
        seed=seed
    )
    
    # Generate timestamps
    base_time = datetime.now() - timedelta(seconds=num_readings)
    timestamps = [base_time + timedelta(seconds=int(t)) for t in data['time_sec']]
    
    # Build all readings
    all_readings = []
    for data_key, sensor in sensors.items():
        values = data[data_key]
        for idx in range(num_readings):
            all_readings.append({
                'sensor_id': sensor.id,
                'value': float(values[idx]),
                'timestamp': timestamps[idx]
            })
    
    # Bulk insert readings
    session.bulk_insert_mappings(SensorReading, all_readings)
    session.commit()
    
    # Create a flight log
    log = AircraftLog(
        aircraft_id=aircraft.id,
        flight_hours=random.uniform(100, 5000),
        date_logged=datetime.now() - timedelta(hours=random.randint(1, 48))
    )
    session.add(log)
    session.commit()
    
    expected_health = 100 - degradation_percent
    print(f"  [OK] {ac_number} ({model}): {degradation_percent}% degraded, ~{expected_health}% health, {len(all_readings)} readings")
    
    return aircraft


def seed_database(num_readings=1000, quick=False):
    """
    Main seeding function.
    
    Args:
        num_readings: Number of sensor readings per aircraft
        quick: If True, create fewer aircraft
    """
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)
    
    # Aircraft configurations with different degradation levels
    if quick:
        aircraft_configs = [
            {"ac_number": "N12345", "model": "Boeing 737-800", "degradation": 15},
            {"ac_number": "N23456", "model": "Airbus A320", "degradation": 45},
            {"ac_number": "N34567", "model": "Boeing 787-9", "degradation": 75},
        ]
    else:
        aircraft_configs = [
            {"ac_number": "N12345", "model": "Boeing 737-800", "degradation": 5},
            {"ac_number": "N23456", "model": "Boeing 737-800", "degradation": 20},
            {"ac_number": "N34567", "model": "Airbus A320", "degradation": 35},
            {"ac_number": "N45678", "model": "Airbus A320", "degradation": 50},
            {"ac_number": "N56789", "model": "Boeing 787-9", "degradation": 65},
            {"ac_number": "N67890", "model": "Boeing 787-9", "degradation": 80},
            {"ac_number": "N78901", "model": "Airbus A350", "degradation": 90},
        ]
    
    try:
        print("="*80)
        print("DATABASE SEEDER - Aircraft with Synthetic APU Sensor Data")
        print("="*80)
        
        start_time = time.time()
        
        # Clear existing data
        clear_database(session)
        
        # Create company
        print("\n[STEP] Creating company...")
        company = create_company(session, "Honeywell Airlines")
        
        # Create aircraft with sensors and readings
        print(f"\n[STEP] Creating {len(aircraft_configs)} aircraft with sensor data...")
        print(f"       ({num_readings} readings per sensor, 6 sensors per aircraft)")
        
        for i, config in enumerate(aircraft_configs):
            create_aircraft_with_sensors(
                session=session,
                company_id=company.id,
                ac_number=config["ac_number"],
                model=config["model"],
                degradation_percent=config["degradation"],
                num_readings=num_readings,
                seed=42 + i  # Reproducible but different for each aircraft
            )
        
        elapsed = time.time() - start_time
        total_readings = len(aircraft_configs) * num_readings * 6
        
        print(f"\n{'='*80}")
        print("SEEDING COMPLETE!")
        print(f"{'='*80}")
        print(f"  Company:          {company.company_name}")
        print(f"  Aircraft:         {len(aircraft_configs)}")
        print(f"  Total Readings:   {total_readings:,}")
        print(f"  Time Elapsed:     {elapsed:.2f} seconds")
        print(f"\n  Expected Health Scores:")
        for config in aircraft_configs:
            expected = 100 - config['degradation']
            status = "🟢" if expected >= 70 else "🟡" if expected >= 40 else "🔴"
            print(f"    {status} {config['ac_number']}: ~{expected}% health ({config['model']})")
        print(f"{'='*80}")
        
    except Exception as e:
        session.rollback()
        print(f"\n[ERROR] {e}")
        import traceback
        traceback.print_exc()
    finally:
        session.close()


def main():
    parser = argparse.ArgumentParser(description="Seed the database with aircraft and sensor data")
    parser.add_argument("--quick", action="store_true", help="Quick mode: fewer aircraft")
    parser.add_argument("--readings", type=int, default=1000, help="Number of readings per sensor (default: 1000)")
    parser.add_argument("--yes", "-y", action="store_true", help="Skip confirmation prompt")
    
    args = parser.parse_args()
    
    if not args.yes:
        print("\n⚠️  This will DELETE all existing data and reseed the database.")
        response = input("Continue? [y/N]: ")
        if response.lower() != 'y':
            print("Cancelled.")
            return
    
    seed_database(num_readings=args.readings, quick=args.quick)


if __name__ == "__main__":
    main()