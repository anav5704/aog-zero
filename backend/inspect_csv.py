"""
Inspect the APU CSV file structure
"""
import pandas as pd
from pathlib import Path

csv_path = Path(__file__).parent.parent / "apu_unit_001.csv"

if not csv_path.exists():
    print(f"❌ CSV file not found: {csv_path}")
    exit(1)

print("="*80)
print("APU CSV FILE INSPECTION")
print("="*80)

df = pd.read_csv(csv_path)

print(f"\n📊 Basic Info:")
print(f"  Rows: {len(df)}")
print(f"  Columns: {len(df.columns)}")

print(f"\n📋 Column Names:")
for i, col in enumerate(df.columns, 1):
    print(f"  {i:2d}. {col}")

print(f"\n🔍 First 5 Rows:")
print(df.head())

print(f"\n📈 Data Types:")
print(df.dtypes)

print(f"\n📊 Statistics:")
print(df.describe())

print(f"\n❓ Missing Values:")
print(df.isnull().sum())

print("="*80)