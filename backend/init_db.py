import os
import time
import psycopg2
from dotenv import load_dotenv

# Load env variables
load_dotenv()

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "learnflow")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "password")

def init_db():
    print("Connecting to PostgreSQL database...")
    retries = 5
    conn = None
    while retries > 0:
        try:
            conn = psycopg2.connect(
                host=DB_HOST,
                port=DB_PORT,
                database=DB_NAME,
                user=DB_USER,
                password=DB_PASSWORD
            )
            break
        except psycopg2.OperationalError as e:
            print(f"Database not ready yet, retrying in 3 seconds... ({retries} retries left)")
            print(e)
            time.sleep(3)
            retries -= 1

    if not conn:
        print("Could not connect to the database. Exiting.")
        return False

    try:
        conn.autocommit = True
        with conn.cursor() as cur:
            # Enable pgvector extension
            print("Enabling vector extension...")
            cur.execute("CREATE EXTENSION IF NOT EXISTS vector;")
            
            # Create document chunks table
            print("Creating document_chunks table...")
            cur.execute("""
                CREATE TABLE IF NOT EXISTS document_chunks (
                    id SERIAL PRIMARY KEY,
                    course_id VARCHAR(50) NOT NULL,
                    content TEXT NOT NULL,
                    page_number INTEGER NOT NULL,
                    embedding vector(768) NOT NULL
                );
            """)
            
            # Create HNSW index for cosine similarity if not exists
            print("Creating HNSW vector index...")
            cur.execute("""
                CREATE INDEX IF NOT EXISTS document_chunks_hnsw_idx 
                ON document_chunks USING hnsw (embedding vector_cosine_ops);
            """)
            
            print("Database initialized successfully!")
            return True
    except Exception as e:
        print(f"Error initializing database: {e}")
        return False
    finally:
        if conn:
            conn.close()

if __name__ == "__main__":
    init_db()
