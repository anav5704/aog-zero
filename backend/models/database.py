from sqlalchemy import (
    create_engine, Column, Integer, String, Float, DateTime, 
    ForeignKey, Text, Boolean, Numeric, Enum
)
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship, sessionmaker
from datetime import datetime
import enum

Base = declarative_base()

class Company(Base):
    __tablename__ = 'user'
    
    id = Column(Integer, primary_key=True)
    company_name = Column(String(200), unique=True, nullable=False)
    aircraft_id = Column(String(100), unique=True, nullable=False)
    # Relationships
    aircraft = relationship("Aircraft", back_populates="company")
    logs = relationship("AircraftLog", back_populates="company")

class Aircraft(Base):
    __tablename__ = 'aircraft'
    
    id = Column(Integer, primary_key=True)
    company_id = Column(Integer, ForeignKey('user.id'), nullable=False)
    model = Column(String(100), nullable=False)
    ac_number = Column(String(50), unique=True, nullable=False)
    
    # Relationships
    company = relationship("Company", back_populates="aircraft")
    parts = relationship("AircraftPart", back_populates="aircraft", cascade="all, delete-orphan")
    logs = relationship("AircraftLog", back_populates="aircraft", cascade="all, delete-orphan")

class PartCategory(enum.Enum):
    APU = "apu"

class AircraftPart(Base):
    __tablename__ = 'aircraft_parts'
    
    id = Column(Integer, primary_key=True)
    ac_id = Column(Integer, ForeignKey('aircraft.id'), nullable=False)
    serial_number = Column(String(100))
    
    # Relationships
    aircraft = relationship("Aircraft", back_populates="parts")
    sensors = relationship("PartSensor", back_populates="part", cascade="all, delete-orphan")

class SensorType(enum.Enum):
    OIL_TEMPERATURE = "oil_temperature"
    COMBUSTION_TEMPERATURE = "combustion_temperature"
    AMBIENT_TEMPERATURE = "ambient_temperature"
    PRESSURE = "pressure"
    RPM = "rpm" 
    GAS = "gas" 
    PROXIMITY = "proximity"
    VIBRATION = "vibration"

class PartSensor(Base):
    __tablename__ = 'part_sensors'
    
    id = Column(Integer, primary_key=True) 
    sensor_type = Column(Enum(SensorType), nullable=False)

    # Relationships
    part = relationship("AircraftPart", back_populates="sensors")
    readings = relationship("SensorReading", back_populates="sensor", cascade="all, delete-orphan")



class SensorReading(Base):
    __tablename__ = 'sensor_readings'
    
    id = Column(Integer, primary_key=True)
    sensor_id = Column(Integer, ForeignKey('part_sensors.id'), nullable=False)
    value = Column(Numeric(10, 2), nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
    # Relationships
    sensor = relationship("PartSensor", back_populates="readings")


class AircraftLog(Base):
    __tablename__ = 'aircraft_logs'
    
    id = Column(Integer, primary_key=True)
    aircraft_id = Column(Integer, ForeignKey('aircraft.id'), nullable=False)
    flight_hours = Column(Float)
    date_logged = Column(DateTime, default=datetime.utcnow, nullable=False)
    
    # Relationships
    aircraft = relationship("Aircraft", back_populates="logs")
    company = relationship("Company", back_populates="logs")

# Database setup
def init_db(database_url='postgresql://postgres:postgres@localhost/postgres'):
    """Initialize the database with all tables"""
    engine = create_engine(database_url, echo=True)
    Base.metadata.create_all(engine)
    return engine
def get_session(engine):
    """Create a new database session"""
    Session = sessionmaker(bind=engine)
    return Session()

# Example usage
if __name__ == "__main__":
    # Initialize database
    engine = init_db()
    session = get_session(engine)
    
    # Example: Create a company
    company = Company(
        company_name="Pacific Airlines",
        company_code="PAC001",
        email="info@pacificairlines.com",
        phone="+1-555-0100",
        address="123 Aviation Blvd, Los Angeles, CA",
        country="United States"
    )
    
    # Example: Create an aircraft
    aircraft = Aircraft(
        company=company,
        registration_number="N12345",
        manufacturer="Boeing",
        model="737-800",
        serial_number="SN001234",
        year_manufactured=2020
    )
    
    # Example: Create a part (APU)
    part = AircraftPart(
        aircraft=aircraft,
        part_number="APU-001",
        part_name="Auxiliary Power Unit",
        category=PartCategory.APU,
        manufacturer="Honeywell",
        serial_number="APU-SN-001",
        location="Tail Section"
    )
    
    # Example: Create a sensor
    sensor = PartSensor(
        part=part,
        sensor_name="APU Temperature Sensor",
        sensor_type=SensorType.TEMPERATURE,
        unit_of_measure="celsius",
        min_threshold=0,
        max_threshold=650,
        reading_interval_seconds=30
    )
    
    # Example: Create a sensor reading
    reading = SensorReading(
        sensor=sensor,
        value=450.5,
        is_anomaly=False
    )
    
    # Example: Create a log entry
    log = AircraftLog(
        aircraft=aircraft,
        company=company,
        title="Routine APU Inspection",
        description="Completed 100-hour APU inspection",
        flight_hours=100.5
    )
    # Add all to session and commit
    session.add_all([company, aircraft, part, sensor, reading, log])
    session.commit()
    
    print("Database initialized with sample data!")
    session.close()