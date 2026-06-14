import os
import json
import math
import warnings
warnings.filterwarnings("ignore", category=FutureWarning)
import random
import fitz  # PyMuPDF
import psycopg2
from pgvector.psycopg2 import register_vector
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import google.generativeai as genai
import requests
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Configure APIs
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)
    print("Gemini API key loaded.")
else:
    print("WARNING: GEMINI_API_KEY is not set. PDF embeddings and Gemini RAG will not work.")

# Model names (updated for current API)
GEMINI_CHAT_MODEL = "gemini-2.5-flash"
GEMINI_EMBED_MODEL = "gemini-embedding-001"

# Database Configuration
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "learnflow")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "password")

# In-memory Vector Database Fallback when PostgreSQL is not running
MOCK_DB_FILE = os.path.join(os.path.dirname(__file__), "mock_db.json")
MOCK_DB = {}

def load_mock_db():
    global MOCK_DB
    if os.path.exists(MOCK_DB_FILE):
        try:
            with open(MOCK_DB_FILE, "r", encoding="utf-8") as f:
                MOCK_DB = json.load(f)
            print(f"Loaded {len(MOCK_DB)} courses from local mock database.")
        except Exception as e:
            print(f"Error loading local mock database: {e}")
            MOCK_DB = {}
    else:
        MOCK_DB = {}

def save_mock_db():
    try:
        with open(MOCK_DB_FILE, "w", encoding="utf-8") as f:
            json.dump(MOCK_DB, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Error saving local mock database: {e}")

load_mock_db()

def cosine_distance(v1, v2):
    dot_product = sum(a * b for a, b in zip(v1, v2))
    norm_v1 = math.sqrt(sum(a * a for a in v1))
    norm_v2 = math.sqrt(sum(b * b for b in v2))
    if norm_v1 == 0 or norm_v2 == 0:
        return 1.0
    similarity = dot_product / (norm_v1 * norm_v2)
    return 1.0 - similarity

# Check if PostgreSQL is available with a short timeout
USE_POSTGRES = False
try:
    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        database=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD,
        connect_timeout=1
    )
    conn.close()
    USE_POSTGRES = True
    print("PostgreSQL connection check successful. Using pgvector database.")
except Exception as e:
    print(f"PostgreSQL not available ({e}). Using in-memory fallback database.")

app = FastAPI(title="Learnflow AI RAG Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request Models
class QueryRequest(BaseModel):
    course_id: str
    query: str
    k: Optional[int] = 4

class AskRequest(BaseModel):
    course_id: str
    question: str

class CourseGenRequest(BaseModel):
    course_id: str

# Helper Database Connection
def get_db_connection():
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            port=DB_PORT,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASSWORD
        )
        return conn
    except Exception as e:
        print(f"Database connection error: {e}")
        raise HTTPException(status_code=500, detail=f"Database connection failed: {e}")

# Helper to get embeddings
def get_embedding(text: str) -> List[float]:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY not configured. Cannot generate embeddings.")
    try:
        result = genai.embed_content(
            model=f"models/{GEMINI_EMBED_MODEL}",
            content=text,
            task_type="retrieval_document"
        )
        return result['embedding']
    except Exception as e:
        print(f"Error generating embedding: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to generate embedding: {e}")

# Helper to call LLM (Gemini)
def call_llm(prompt: str, json_format: bool = False) -> str:
    if not GEMINI_API_KEY:
        raise HTTPException(status_code=500, detail="GEMINI_API_KEY not configured.")
    try:
        model = genai.GenerativeModel(GEMINI_CHAT_MODEL)
        config = {"response_mime_type": "application/json"} if json_format else {}
        response = model.generate_content(prompt, generation_config=config)
        return response.text
    except Exception as e:
        print(f"Gemini API error: {e}")
        raise HTTPException(status_code=500, detail=f"Gemini LLM call failed: {e}")

# Retrieve chunks for course
def retrieve_chunks(course_id: str, query: str, k: int = 5) -> List[dict]:
    query_vector = get_embedding(query)
    
    if not USE_POSTGRES:
        if course_id not in MOCK_DB:
            return []
        
        chunks = MOCK_DB[course_id]
        results = []
        for chunk in chunks:
            dist = cosine_distance(query_vector, chunk["embedding"])
            results.append({
                "content": chunk["content"],
                "page_number": chunk["page_number"],
                "similarity": 1.0 - dist
            })
        results.sort(key=lambda x: x["similarity"], reverse=True)
        return results[:k]

    conn = get_db_connection()
    try:
        register_vector(conn)
        with conn.cursor() as cur:
            # Query cosine similarity using the <=> operator
            cur.execute("""
                SELECT content, page_number, 1 - (embedding <=> %s) AS similarity
                FROM document_chunks
                WHERE course_id = %s
                ORDER BY embedding <=> %s
                LIMIT %s;
            """, (query_vector, course_id, query_vector, k))
            
            rows = cur.fetchall()
            results = []
            for row in rows:
                results.append({
                    "content": row[0],
                    "page_number": row[1],
                    "similarity": float(row[2])
                })
            return results
    except Exception as e:
        print(f"Error retrieving chunks: {e}")
        raise HTTPException(status_code=500, detail=f"Database vector query failed: {e}")
    finally:
        conn.close()

# 1. Upload & Process PDF
@app.post("/upload-pdf")
async def upload_pdf(course_id: str = Form(...), file: UploadFile = File(...)):
    try:
        file_bytes = await file.read()
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid PDF file: {e}")

    chunks = []
    for page_idx, page in enumerate(doc):
        page_text = page.get_text()
        if not page_text.strip():
            continue
        
        # Split into blocks of ~1000 characters with 150 characters overlap
        start = 0
        text_len = len(page_text)
        while start < text_len:
            end = min(start + 1000, text_len)
            chunk = page_text[start:end].strip()
            if len(chunk) > 40:
                chunks.append((chunk, page_idx + 1))
            if end >= text_len:
                break
            start += 850  # 150 overlap

    if not chunks:
        raise HTTPException(status_code=400, detail="No text could be extracted from the PDF.")

    print(f"Extracted {len(chunks)} chunks from PDF for course_id {course_id}")

    # Generate embeddings and store in DB
    if not USE_POSTGRES:
        MOCK_DB[course_id] = []
        for chunk_content, page_num in chunks:
            vector = get_embedding(chunk_content)
            MOCK_DB[course_id].append({
                "content": chunk_content,
                "page_number": page_num,
                "embedding": vector
            })
        save_mock_db()
        return {
            "success": True, 
            "message": f"PDF processed successfully (local fallback). Stored {len(chunks)} text chunks.",
            "chunks_count": len(chunks)
        }

    conn = get_db_connection()
    try:
        register_vector(conn)
        with conn.cursor() as cur:
            # First clean up any existing chunks for this course
            cur.execute("DELETE FROM document_chunks WHERE course_id = %s;", (course_id,))
            
            for chunk_content, page_num in chunks:
                vector = get_embedding(chunk_content)
                cur.execute("""
                    INSERT INTO document_chunks (course_id, content, page_number, embedding)
                    VALUES (%s, %s, %s, %s);
                """, (course_id, chunk_content, page_num, vector))
        
        conn.commit()
        return {
            "success": True, 
            "message": f"PDF processed successfully. Stored {len(chunks)} text chunks.",
            "chunks_count": len(chunks)
        }
    except Exception as e:
        print(f"Failed to store chunks: {e}")
        raise HTTPException(status_code=500, detail=f"Database insertion failed: {e}")
    finally:
        conn.close()

# 1b. Upload & Process Text
@app.post("/upload-text")
async def upload_text(course_id: str = Form(...), text: str = Form(...)):
    if not text.strip():
        raise HTTPException(status_code=400, detail="Empty text provided.")

    # Split into blocks of ~1000 characters with 150 characters overlap
    chunks = []
    text_len = len(text)
    start = 0
    page_num = 1
    while start < text_len:
        end = min(start + 1000, text_len)
        chunk = text[start:end].strip()
        if len(chunk) > 40:
            chunks.append((chunk, page_num))
            if len(chunks) % 3 == 0:
                page_num += 1
        if end >= text_len:
            break
        start += 850  # 150 overlap

    print(f"Extracted {len(chunks)} chunks from text for course_id {course_id}")

    # Generate embeddings and store in DB
    if not USE_POSTGRES:
        MOCK_DB[course_id] = []
        for chunk_content, p_num in chunks:
            vector = get_embedding(chunk_content)
            MOCK_DB[course_id].append({
                "content": chunk_content,
                "page_number": p_num,
                "embedding": vector
            })
        save_mock_db()
        return {
            "success": True, 
            "message": f"Text processed successfully (local fallback). Stored {len(chunks)} chunks.",
            "chunks_count": len(chunks)
        }

    conn = get_db_connection()
    try:
        register_vector(conn)
        with conn.cursor() as cur:
            # First clean up any existing chunks for this course
            cur.execute("DELETE FROM document_chunks WHERE course_id = %s;", (course_id,))
            
            for chunk_content, p_num in chunks:
                vector = get_embedding(chunk_content)
                cur.execute("""
                    INSERT INTO document_chunks (course_id, content, page_number, embedding)
                    VALUES (%s, %s, %s, %s);
                """, (course_id, chunk_content, p_num, vector))
        
        conn.commit()
        return {
            "success": True, 
            "message": f"Text processed successfully. Stored {len(chunks)} chunks.",
            "chunks_count": len(chunks)
        }
    except Exception as e:
        print(f"Failed to store text chunks: {e}")
        raise HTTPException(status_code=500, detail=f"Database insertion failed: {e}")
    finally:
        conn.close()

# 2. Query Vector DB Directly
@app.post("/query")
async def query_vector_db(req: QueryRequest):
    chunks = retrieve_chunks(req.course_id, req.query, req.k)
    return {"success": True, "data": chunks}

# 3. Ask Tutor (RAG Chat)
@app.post("/ask-tutor")
async def ask_tutor(req: AskRequest):
    # Retrieve relevant context
    chunks = retrieve_chunks(req.course_id, req.question, k=4)
    context_str = "\n---\n".join([f"[Page {c['page_number']}]: {c['content']}" for c in chunks])
    
    prompt = f"""
    You are an expert AI Study Tutor. Answer the user's question accurately using only the provided context.
    If the context doesn't contain the answer, use your general knowledge but mention that it is not explicitly stated in the source document.
    Keep your answer educational, structured, and easy to understand.
    Use LaTeX formatting for mathematical formulas if needed (e.g. $E = mc^2$ or $$E = mc^2$$).
    
    --- CONTEXT FROM DOCUMENT ---
    {context_str}
    
    --- USER QUESTION ---
    {req.question}
    
    --- YOUR TUTOR ANSWER ---
    """
    answer = call_llm(prompt)
    
    # Formulate citations matching frontend's ChatMessage interface
    citations = []
    for c in chunks:
        if c["similarity"] > 0.4:
            citations.append({
                "text": c["content"][:100] + "...",
                "source": f"Page {c['page_number']}",
                "pageNumber": c["page_number"]
            })
            
    return {
        "success": True, 
        "answer": answer,
        "citations": citations[:2] # Top 2 citations
    }

# 4. Generate Structured Course
@app.post("/generate-course")
async def generate_course(req: CourseGenRequest):
    if not USE_POSTGRES:
        if req.course_id not in MOCK_DB or not MOCK_DB[req.course_id]:
            raise HTTPException(status_code=400, detail="No document content available for this course. Please upload PDF/text first.")
        
        # Sort local chunks by page_number, limit to 15
        local_chunks = sorted(MOCK_DB[req.course_id], key=lambda x: x["page_number"])[:15]
        outline_text = "\n---\n".join([f"[Page {c['page_number']}]: {c['content'][:800]}" for c in local_chunks])
    else:
        # Retrieve general outline chunks (e.g. Page 1, Page 2 or some spread out chunks)
        conn = get_db_connection()
        try:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT content, page_number 
                    FROM document_chunks 
                    WHERE course_id = %s 
                    ORDER BY page_number ASC, id ASC 
                    LIMIT 15;
                """, (req.course_id,))
                rows = cur.fetchall()
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Database query failed: {e}")
        finally:
            conn.close()

        if not rows:
            raise HTTPException(status_code=400, detail="No document content available for this course. Please upload PDF first.")

        outline_text = "\n---\n".join([f"[Page {r[1]}]: {r[0][:800]}" for r in rows])
    
    prompt = f"""
    Act as an expert educator. Based on the following extracted text from a PDF, generate a structured educational course.
    Divide the course into logical chapters, with each chapter containing 1 to 2 detailed lessons.
    Ensure that lesson contents are comprehensive, educational, and structured in clear markdown.
    
    Format the output AS A VALID JSON OBJECT EXACTLY matching this structure:
    {{
        "title": "Course Title",
        "description": "Brief course description",
        "chapters": [
            {{
                "title": "Chapter Title",
                "description": "Chapter description",
                "lessons": [
                    {{
                        "title": "Lesson Title",
                        "content": "Detailed educational content in Markdown format. Go in-depth on the concepts from the PDF context. Use LaTeX for math if needed.",
                        "summary": "Short 1-2 sentence summary",
                        "keyPoints": ["Core Point 1", "Core Point 2", "Core Point 3"]
                    }}
                ]
            }}
        ]
    }}
    
    TEXT OUTLINE / EXCERPTS:
    {outline_text}
    """
    
    response_str = call_llm(prompt, json_format=True)
    try:
        course_data = json.loads(response_str)
        return {"success": True, "data": course_data}
    except Exception as e:
        print(f"Failed to parse course JSON: {e}")
        # Try to clean json formatting markdown wrapper if present
        try:
            if "```json" in response_str:
                cleaned = response_str.split("```json")[1].split("```")[0].strip()
                course_data = json.loads(cleaned)
                return {"success": True, "data": course_data}
        except:
            pass
        raise HTTPException(status_code=500, detail="LLM generated invalid JSON structure for the course.")

# 5. Generate Quiz
@app.post("/generate-quiz")
async def generate_quiz(req: CourseGenRequest):
    if not USE_POSTGRES:
        if req.course_id not in MOCK_DB or not MOCK_DB[req.course_id]:
            raise HTTPException(status_code=400, detail="No context available for quiz.")
        
        # Select up to 6 random chunks
        local_chunks = MOCK_DB[req.course_id]
        sample_size = min(len(local_chunks), 6)
        selected = random.sample(local_chunks, sample_size)
        context_text = "\n---\n".join([c["content"] for c in selected])
    else:
        # Fetch random/representative chunks across the document
        conn = get_db_connection()
        try:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT content 
                    FROM document_chunks 
                    WHERE course_id = %s 
                    ORDER BY RANDOM() 
                    LIMIT 6;
                """, (req.course_id,))
                rows = cur.fetchall()
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Database query failed: {e}")
        finally:
            conn.close()

        if not rows:
            raise HTTPException(status_code=400, detail="No context available for quiz.")

        context_text = "\n---\n".join([r[0] for r in rows])
    
    prompt = f"""
    Based on the following document context, generate a quiz with 5 multiple-choice questions.
    Format the output AS A VALID JSON OBJECT EXACTLY matching this structure:
    {{
        "questions": [
            {{
                "question": "Question text based on the source context",
                "options": ["Option A", "Option B", "Option C", "Option D"],
                "correctIndex": 0,
                "explanation": "Why this specific option is correct"
            }}
        ]
    }}
    
    CONTEXT:
    {context_text}
    """
    
    response_str = call_llm(prompt, json_format=True)
    try:
        quiz_data = json.loads(response_str)
        return {"success": True, "data": quiz_data}
    except Exception as e:
        print(f"Failed to parse quiz JSON: {e}")
        try:
            if "```json" in response_str:
                cleaned = response_str.split("```json")[1].split("```")[0].strip()
                quiz_data = json.loads(cleaned)
                return {"success": True, "data": quiz_data}
        except:
            pass
        raise HTTPException(status_code=500, detail="LLM generated invalid JSON structure for the quiz.")

# 6. Generate Flashcards
@app.post("/generate-flashcards")
async def generate_flashcards(req: CourseGenRequest):
    if not USE_POSTGRES:
        if req.course_id not in MOCK_DB or not MOCK_DB[req.course_id]:
            raise HTTPException(status_code=400, detail="No context available for flashcards.")
        
        # Select up to 5 random chunks
        local_chunks = MOCK_DB[req.course_id]
        sample_size = min(len(local_chunks), 5)
        selected = random.sample(local_chunks, sample_size)
        context_text = "\n---\n".join([c["content"] for c in selected])
    else:
        # Fetch representative chunks
        conn = get_db_connection()
        try:
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT content 
                    FROM document_chunks 
                    WHERE course_id = %s 
                    ORDER BY RANDOM() 
                    LIMIT 5;
                """, (req.course_id,))
                rows = cur.fetchall()
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Database query failed: {e}")
        finally:
            conn.close()

        if not rows:
            raise HTTPException(status_code=400, detail="No context available for flashcards.")

        context_text = "\n---\n".join([r[0] for r in rows])
    
    prompt = f"""
    Create a set of 8 educational flashcards summarizing key definitions, formulas, or concepts from the context below.
    Format the output AS A VALID JSON OBJECT EXACTLY matching this structure:
    {{
        "flashcards": [
            {{
                "front": "Question, Term, or Formula",
                "back": "Answer, Explanation, or Definition"
            }}
        ]
    }}
    
    CONTEXT:
    {context_text}
    """
    
    response_str = call_llm(prompt, json_format=True)
    try:
        flash_data = json.loads(response_str)
        return {"success": True, "data": flash_data["flashcards"]}
    except Exception as e:
        print(f"Failed to parse flashcards JSON: {e}")
        try:
            if "```json" in response_str:
                cleaned = response_str.split("```json")[1].split("```")[0].strip()
                flash_data = json.loads(cleaned)
                return {"success": True, "data": flash_data["flashcards"]}
        except:
            pass
        raise HTTPException(status_code=500, detail="LLM generated invalid JSON structure for flashcards.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("rag_service:app", host="0.0.0.0", port=8002, reload=False)
