import os
import sys
import random
from datetime import datetime, timedelta

# ensure backend (project root) is on sys.path so "import models" works when running this script directly
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from models.database import (
    get_session, init_db, Company, Aircraft, AircraftPart,
    PartSensor, SensorReading, SensorType, AircraftLog
)
from config import Config

def generate_sensor_value(sensor_type, is_normal=True):
    """
    Return a realistic float value for a given sensor_type.
    Handles common sensor type names (case-insensitive):
      - temperature -> degrees C (10..90)
      - pressure -> bar/kPa (0.5..8)
      - rpm -> rotations per minute (1000..6000)
      - vibration -> g or mm/s (0..5)
      - fuel -> percent (0..100)
      - default -> 0..100
    """
    name = (sensor_type.name if hasattr(sensor_type, "name") else str(sensor_type)).upper()
    jitter = lambda base, span: round(base + random.uniform(-span, span), 2)

    if "TEMP" in name or "TEMPERATURE" in name or "C" in name and "TEMP" in name:
        return jitter(65 if is_normal else 85, 5)  # operating temp
    if "PRESS" in name or "BAR" in name:
        return jitter(5.0 if is_normal else 7.0, 0.4)
    if "RPM" in name:
        return jitter(2500 if is_normal else 4500, 300)
    if "VIB" in name or "VIBRATION" in name:
        return jitter(0.8 if is_normal else 3.0, 0.5)
    if "FUEL" in name:
        return round(random.uniform(15, 100) if is_normal else random.uniform(0, 15), 1)
    # fallback
    return round(random.uniform(0, 100), 2)


def seed_compact_database(num_companies=10, readings_per_sensor: int = 30, include_readings: bool = False):
    """
    Quickly seed the database with num_companies companies and one aircraft each.
    If include_readings is True, generate readings_per_sensor readings per sensor around
    each aircraft log timestamp. Each aircraft will now have multiple logs.
    """
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)

    company_names = [
        "Pacific Airlines", "SkyHigh Aviation", "Global Air Services",
        "AeroTech Solutions", "Continental Flight Systems", "Eastern Airways",
        "Western Air Transport", "Northern Aviation Group", "Southern Skies Inc",
        "TransWorld Airlines"
    ]

    try:
        print("=" * 60)
        print(f"Quick seeding: {num_companies} companies (compact mode)")
        if include_readings:
            print(f"Generating {readings_per_sensor} readings per sensor per log")
        print("=" * 60)

        for i in range(num_companies):
            name = company_names[i % len(company_names)] + f" #{i+1}"
            company = Company(company_name=name, aircraft_id=f"FLEET-{1000 + i}")
            session.add(company)
            session.flush()

            aircraft = Aircraft(
                company_id=company.id,
                model=f"Model-{i+1}",
                ac_number=f"N{10000 + i}{chr(65 + (i % 26))}"
            )
            session.add(aircraft)
            session.flush()

            apu = AircraftPart(ac_id=aircraft.id, serial_number=f"APU-SN-{1000 + i}")
            session.add(apu)
            session.flush()

            # add sensors
            sensors = []
            for sensor_type in SensorType:
                sensor = PartSensor(part_id=apu.id, sensor_type=sensor_type)
                session.add(sensor)
                sensors.append(sensor)
            session.flush()

            # create multiple logs per aircraft (2..6 logs)
            logs_count = random.randint(2, 6)
            log_times = []
            # spread logs backwards in time
            for li in range(logs_count):
                # space logs by 1..3 days and random hours
                days_back = (logs_count - li) * random.randint(1, 3)
                hours_back = random.randint(0, 23)
                log_time = datetime.utcnow() - timedelta(days=days_back, hours=hours_back)
                log = AircraftLog(
                    aircraft_id=aircraft.id,
                    # realistic flight hours between 20 and 100
                    flight_hours=round(random.uniform(20, 100), 1),
                    date_logged=log_time
                )
                session.add(log)
                session.flush()
                log_times.append(log_time)

                # optionally generate readings for each log
                if include_readings and sensors:
                    readings = []
                    window = timedelta(minutes=30)
                    start = log_time - window
                    if readings_per_sensor > 1:
                        step = (window * 2) / (readings_per_sensor - 1)
                    else:
                        step = timedelta(seconds=0)

                    for sensor in sensors:
                        is_normal = random.random() > 0.05  # 95% normal
                        for r in range(readings_per_sensor):
                            ts = start + step * r
                            value = generate_sensor_value(sensor.sensor_type, is_normal=is_normal)
                            readings.append(
                                SensorReading(sensor_id=sensor.id, value=value, timestamp=ts)
                            )

                    session.add_all(readings)
                    session.flush()

            session.commit()
            print(f"  ✓ {company.company_name}: {aircraft.ac_number} ({aircraft.model}) — logs: {logs_count}")

        print("\n✅ Quick seeding completed.")
    except Exception as e:
        session.rollback()
        print(f"❌ Error during quick seeding: {e}")
        raise
    finally:
        session.close()

def clear_all_data():
    """Clear all data from the database"""
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)
    
    try:
        print("\n⚠️  CLEARING ALL DATA FROM DATABASE...")
        print("-" * 70)
        
        # Delete in order of dependencies
        readings_count = session.query(SensorReading).delete()
        print(f"  ✓ Deleted {readings_count:,} sensor readings")
        
        sensors_count = session.query(PartSensor).delete()
        print(f"  ✓ Deleted {sensors_count} sensors")
        
        logs_count = session.query(AircraftLog).delete()
        print(f"  ✓ Deleted {logs_count} aircraft logs")
        
        parts_count = session.query(AircraftPart).delete()
        print(f"  ✓ Deleted {parts_count} aircraft parts")
        
        aircraft_count = session.query(Aircraft).delete()
        print(f"  ✓ Deleted {aircraft_count} aircraft")
        
        companies_count = session.query(Company).delete()
        print(f"  ✓ Deleted {companies_count} companies")
        
        session.commit()
        
        total = readings_count + sensors_count + logs_count + parts_count + aircraft_count + companies_count
        print(f"\n  Total records deleted: {total:,}")
        print("-" * 70)
        
    except Exception as e:
        session.rollback()
        print(f"❌ Error clearing data: {e}")
    finally:
        session.close()

def view_database_summary():
    """View summary of current database"""
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)
    
    try:
        print("\n" + "=" * 70)
        print("DATABASE SUMMARY")
        print("=" * 70)
        
        companies_count = session.query(Company).count()
        aircraft_count = session.query(Aircraft).count()
        parts_count = session.query(AircraftPart).count()
        sensors_count = session.query(PartSensor).count()
        readings_count = session.query(SensorReading).count()
        logs_count = session.query(AircraftLog).count()
        
        print(f"\n  Companies: {companies_count}")
        print(f"  Aircraft: {aircraft_count}")
        print(f"  APU Parts: {parts_count}")
        print(f"  Sensors: {sensors_count}")
        print(f"  Sensor Readings: {readings_count:,}")
        print(f"  Aircraft Logs: {logs_count}")
        print(f"\n  Total Records: {companies_count + aircraft_count + parts_count + sensors_count + readings_count + logs_count:,}")
        
        if companies_count > 0:
            print("\n" + "-" * 70)
            print("COMPANIES:")
            companies = session.query(Company).all()
            for company in companies:
                aircraft = session.query(Aircraft).filter_by(company_id=company.id).first()
                print(f"  • {company.company_name} → {aircraft.ac_number if aircraft else 'No aircraft'}")
        
        print("\n" + "=" * 70)
        
    except Exception as e:
        print(f"❌ Error viewing summary: {e}")
    finally:
        session.close()

if __name__ == "__main__":
    import sys
    import argparse

    parser = argparse.ArgumentParser(description="Seed the aircraft database.")
    parser.add_argument("--quick", action="store_true", help="Quick mode (creates few rows).")
    parser.add_argument("--with-readings", action="store_true", help="Also generate sensor readings for the seeded flights.")
    parser.add_argument("--readings", type=int, default=30, help="Number of readings per sensor when --with-readings is used.")
    args = parser.parse_args()

    if args.quick:
        seed_compact_database(num_companies=10, readings_per_sensor=args.readings, include_readings=args.with_readings)
        sys.exit(0)

    # Check command line arguments
    if len(sys.argv) > 1:
        if sys.argv[1] == "--clear":
            clear_all_data()
            sys.exit(0)
        elif sys.argv[1] == "--view":
            view_database_summary()
            sys.exit(0)
        elif sys.argv[1] == "--help":
            print("\nUsage:")
            print("  python seed_sensor_data.py           # Seed entire database")
            print("  python seed_sensor_data.py --clear   # Clear all data")
            print("  python seed_sensor_data.py --view    # View database summary")
            print("  python seed_sensor_data.py --help    # Show this help")
            print("\nCustomization:")
            print("  Edit the script to change:")
            print("    - num_companies (default: 10)")
            print("    - days_of_readings (default: 30)")
            print("    - readings_per_day (default: 1440 = every minute)")
            print("    - anomaly_percentage (default: 5%)")
            sys.exit(0)

    # Seed the entire database
    seed_complete_database(
        num_companies=10,          # Create 10 companies
        days_of_readings=30,       # 30 days of history
        readings_per_day=1440,     # Reading every minute (24*60)
        anomaly_percentage=5       # 5% anomalies
    )