import os
import sys
# ensure backend (project root) is on sys.path so "import models" works when running this script directly
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import random
from datetime import datetime, timedelta
from models.database import (
    get_session, init_db, Company, Aircraft, AircraftPart,
    PartSensor, SensorReading, SensorType, AircraftLog
)
from config import Config

def generate_sensor_value(sensor_type, is_normal=True):
    """Generate realistic sensor values based on sensor type"""
    
    ranges = {
        SensorType.OIL_TEMPERATURE: {
            'normal': (80, 120),
            'anomaly': [(0, 50), (140, 180)]
        },
        SensorType.COMBUSTION_TEMPERATURE: {
            'normal': (350, 550),
            'anomaly': [(0, 200), (600, 800)]
        },
        SensorType.AMBIENT_TEMPERATURE: {
            'normal': (15, 35),
            'anomaly': [(-10, 5), (45, 60)]
        },
        SensorType.PRESSURE: {
            'normal': (50, 90),
            'anomaly': [(0, 30), (95, 120)]
        },
        SensorType.RPM: {
            'normal': (10000, 25000),
            'anomaly': [(0, 5000), (28000, 35000)]
        },
        SensorType.VIBRATION: {
            'normal': (0, 5),
            'anomaly': [(8, 15)]
        }
    }
    
    sensor_range = ranges.get(sensor_type)
    
    if is_normal:
        min_val, max_val = sensor_range['normal']
        return round(random.uniform(min_val, max_val), 2)
    else:
        anomaly_ranges = sensor_range['anomaly']
        selected_range = random.choice(anomaly_ranges)
        min_val, max_val = selected_range
        return round(random.uniform(min_val, max_val), 2)

def seed_complete_database(num_companies=10, days_of_readings=30, readings_per_day=1440, anomaly_percentage=5):
    """
    Seed the entire database with complete data
    
    Args:
        num_companies: Number of companies to create
        days_of_readings: Number of days of sensor readings history
        readings_per_day: Number of readings per sensor per day
        anomaly_percentage: Percentage of readings that should be anomalies
    """
    
    engine = init_db(Config.DATABASE_URL)
    session = get_session(engine)
    
    # Sample data pools
    company_names = [
        "Pacific Airlines", "SkyHigh Aviation", "Global Air Services",
        "AeroTech Solutions", "Continental Flight Systems", "Eastern Airways",
        "Western Air Transport", "Northern Aviation Group", "Southern Skies Inc",
        "TransWorld Airlines"
    ]
    
    aircraft_models = [
        "Boeing 737-800", "Airbus A320", "Boeing 777-300ER", "Airbus A350",
        "Boeing 787-9", "Airbus A380", "Boeing 747-8", "Embraer E190",
        "Bombardier CRJ900", "ATR 72-600"
    ]
    
    try:
        print("=" * 70)
        print("SEEDING ENTIRE DATABASE")
        print("=" * 70)
        print(f"\nConfiguration:")
        print(f"  Companies: {num_companies}")
        print(f"  Days of sensor history: {days_of_readings}")
        print(f"  Readings per sensor per day: {readings_per_day}")
        print(f"  Anomaly rate: {anomaly_percentage}%")
        print("-" * 70)
        
        all_companies = []
        all_aircraft = []
        all_parts = []
        all_sensors = []
        total_readings = 0
        total_logs = 0
        
        # Create companies with aircraft, parts, sensors, readings, and logs
        for i in range(num_companies):
            print(f"\n[{i+1}/{num_companies}] Creating company: {company_names[i]}")
            
            # Create company
            company = Company(
                company_name=company_names[i],
                aircraft_id=f"FLEET-{1000 + i}"
            )
            session.add(company)
            session.flush()  # Get the company ID
            all_companies.append(company)
            
            # Create 1 aircraft per company
            aircraft = Aircraft(
                company_id=company.id,
                model=aircraft_models[i],
                ac_number=f"N{10000 + i}{chr(65 + i)}"
            )
            session.add(aircraft)
            session.flush()
            all_aircraft.append(aircraft)
            print(f"  ✓ Aircraft: {aircraft.ac_number} ({aircraft.model})")
            
            # Create 1 APU part per aircraft
            apu = AircraftPart(
                ac_id=aircraft.id,
                serial_number=f"APU-SN-{1000 + i}"
            )
            session.add(apu)
            session.flush()
            all_parts.append(apu)
            print(f"  ✓ APU: {apu.serial_number}")
            
            # Create all 6 sensor types for this APU
            sensors_for_apu = []
            for sensor_type in SensorType:
                sensor = PartSensor(
                    part=apu,
                    sensor_type=sensor_type
                )
                session.add(sensor)
                sensors_for_apu.append(sensor)
                all_sensors.append(sensor)
            
            session.flush()
            print(f"  ✓ Created {len(sensors_for_apu)} sensors")
            
            # Create sensor readings for each sensor
            end_time = datetime.utcnow()
            start_time = end_time - timedelta(days=days_of_readings)
            total_sensor_readings = readings_per_day * days_of_readings
            
            readings_count = 0
            for sensor in sensors_for_apu:
                readings = []
                for j in range(total_sensor_readings):
                    time_increment = (end_time - start_time) / total_sensor_readings
                    timestamp = start_time + (time_increment * j)
                    
                    is_anomaly = random.randint(1, 100) <= anomaly_percentage
                    value = generate_sensor_value(sensor.sensor_type, is_normal=not is_anomaly)
                    
                    reading = SensorReading(
                        sensor_id=sensor.id,
                        value=value,
                        timestamp=timestamp
                    )
                    readings.append(reading)
                    
                    # Batch insert every 5000 readings
                    if len(readings) >= 5000:
                        session.bulk_save_objects(readings)
                        session.commit()
                        readings_count += len(readings)
                        readings = []
                
                # Insert remaining readings
                if readings:
                    session.bulk_save_objects(readings)
                    session.commit()
                    readings_count += len(readings)
            
            total_readings += readings_count
            print(f"  ✓ Generated {readings_count:,} sensor readings")
            
            # Create 3-5 aircraft logs per aircraft
            num_logs = random.randint(3, 5)
            for j in range(num_logs):
                log_date = datetime.utcnow() - timedelta(days=random.randint(1, days_of_readings))
                log = AircraftLog(
                    aircraft_id=aircraft.id,
                    flight_hours=round(random.uniform(50, 500), 1),
                    date_logged=log_date
                )
                session.add(log)
                total_logs += 1
            
            session.commit()
            print(f"  ✓ Created {num_logs} aircraft logs")
        
        # Final commit
        session.commit()
        
        # Print summary
        print("\n" + "=" * 70)
        print("✅ DATABASE SEEDING COMPLETED SUCCESSFULLY!")
        print("=" * 70)
        print(f"\n📊 Summary:")
        print(f"  Companies created: {len(all_companies)}")
        print(f"  Aircraft created: {len(all_aircraft)}")
        print(f"  APU parts created: {len(all_parts)}")
        print(f"  Sensors created: {len(all_sensors)}")
        print(f"  Sensor readings created: {total_readings:,}")
        print(f"  Aircraft logs created: {total_logs}")
        print(f"\n  Total records: {len(all_companies) + len(all_aircraft) + len(all_parts) + len(all_sensors) + total_readings + total_logs:,}")
        
        # Show sample data
        print("\n" + "=" * 70)
        print("📋 SAMPLE DATA:")
        print("=" * 70)
        
        for i, company in enumerate(all_companies[:3]):  # Show first 3
            aircraft = session.query(Aircraft).filter_by(company_id=company.id).first()
            parts = session.query(AircraftPart).filter_by(ac_id=aircraft.id).count()
            sensors = session.query(PartSensor).join(AircraftPart).filter(
                AircraftPart.ac_id == aircraft.id
            ).count()
            readings = session.query(SensorReading).join(PartSensor).join(AircraftPart).filter(
                AircraftPart.ac_id == aircraft.id
            ).count()
            logs = session.query(AircraftLog).filter_by(aircraft_id=aircraft.id).count()
            
            print(f"\n{i+1}. {company.company_name} (Fleet: {company.aircraft_id})")
            print(f"   └─ Aircraft: {aircraft.ac_number} - {aircraft.model}")
            print(f"      └─ APU Parts: {parts}")
            print(f"         └─ Sensors: {sensors}")
            print(f"            └─ Readings: {readings:,}")
            print(f"      └─ Flight Logs: {logs}")
        
        if len(all_companies) > 3:
            print(f"\n   ... and {len(all_companies) - 3} more companies")
        
        print("\n" + "=" * 70)
        
    except Exception as e:
        session.rollback()
        print(f"\n❌ Error during seeding: {e}")
        import traceback
        traceback.print_exc()
        raise
    finally:
        session.close()

def seed_compact_database(num_companies=10):
    """
    Quickly seed the database with num_companies companies and one aircraft each.
    This creates minimal data (no bulk sensor readings) so it runs fast locally.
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
        print("=" * 60)

        for i in range(num_companies):
            # reuse name list safely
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

            # add sensors but no readings
            for sensor_type in SensorType:
                sensor = PartSensor(part=apu, sensor_type=sensor_type)
                session.add(sensor)

            # single log
            log = AircraftLog(
                aircraft_id=aircraft.id,
                flight_hours=round(random.uniform(50, 500), 1),
                date_logged=datetime.utcnow()
            )
            session.add(log)

            session.commit()
            print(f"  ✓ {company.company_name}: {aircraft.ac_number} ({aircraft.model})")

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
    
    print("=" * 70)
    print("AIRCRAFT DATABASE SEEDER")
    print("=" * 70)
    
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
        elif sys.argv[1] == "--quick":
            seed_compact_database(num_companies=10)
            sys.exit(0)

    # Seed the entire database
    seed_complete_database(
        num_companies=10,          # Create 10 companies
        days_of_readings=30,       # 30 days of history
        readings_per_day=1440,     # Reading every minute (24*60)
        anomaly_percentage=5       # 5% anomalies
    )