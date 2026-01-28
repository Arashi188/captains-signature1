import sqlite3
import os
from config import DATABASE_PATH

def init_database():
    """Initialize the database with schema and sample data."""
    
    # Ensure database directory exists
    db_dir = os.path.dirname(DATABASE_PATH)
    os.makedirs(db_dir, exist_ok=True)
    
    # Connect to SQLite database
    conn = sqlite3.connect(DATABASE_PATH)
    cursor = conn.cursor()
    
    try:
        # Read schema file
        schema_path = os.path.join(os.path.dirname(__file__), 'schema.sql')
        with open(schema_path, 'r') as f:
            schema_sql = f.read()
        
        # Execute schema SQL
        cursor.executescript(schema_sql)
        
        # Commit changes
        conn.commit()
        
        print(f"Database initialized successfully at {DATABASE_PATH}")
        
        # Verify tables were created
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
        tables = cursor.fetchall()
        print("Tables created:", [table[0] for table in tables])
        
        # Count sample data
        cursor.execute("SELECT COUNT(*) FROM products;")
        product_count = cursor.fetchone()[0]
        print(f"Sample products inserted: {product_count}")
        
        cursor.execute("SELECT COUNT(*) FROM delivery_fees;")
        delivery_fees_count = cursor.fetchone()[0]
        print(f"Delivery fees inserted: {delivery_fees_count}")
        
    except Exception as e:
        print(f"Error initializing database: {e}")
        conn.rollback()
        
    finally:
        conn.close()

if __name__ == '__main__':
    init_database()