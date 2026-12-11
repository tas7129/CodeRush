from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import engine

app = FastAPI(title="CurriculumLens API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["*"], allow_headers=["*"])


class JD(BaseModel):
    text: str
    moves: dict[str, int] = {}
    rejected: list[str] = []


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/curriculum")
def curriculum():
    return engine.CURRICULUM


@app.get("/api/sample-jds")
def sample_jds():
    return engine.JDS


@app.post("/api/analyse")
def analyse(jd: JD):
    return engine.analyse(jd.text, jd.moves, jd.rejected)


@app.post("/api/student")
def student(jd: JD):
    return engine.student_readiness(jd.text, jd.moves, jd.rejected)
