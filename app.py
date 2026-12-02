import os
import sqlite3
from contextlib import asynccontextmanager, closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints

ROOT = Path(__file__).resolve().parent
DB = Path(os.getenv("PRACTICE_DB", ROOT / "practice.sqlite3"))
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Outcome = Literal["solo", "hint", "stuck"]
CATALOG = {
    "Arrays & Hashing": ["Two Sum", "Group Anagrams", "Top K Frequent Elements"],
    "Sliding Window": ["Longest Substring Without Repeating Characters", "Minimum Window Substring", "Permutation in String"],
    "Graphs": ["Number of Islands", "Clone Graph", "Course Schedule"],
    "Trees": ["Maximum Depth of Binary Tree", "Invert Binary Tree", "Validate Binary Search Tree"],
    "Dynamic Programming": ["Climbing Stairs", "House Robber", "Coin Change"],
    "Binary Search": ["Binary Search", "Search in Rotated Sorted Array", "Find Minimum in Rotated Sorted Array"],
    "Two Pointers": ["Valid Palindrome", "Container With Most Water", "3Sum"],
    "Stacks": ["Valid Parentheses", "Min Stack", "Daily Temperatures"],
}
REVIEW_DAYS = {"solo": 7, "hint": 2, "stuck": 1}


class Attempt(BaseModel):
    title: Title
    topic: Title
    outcome: Outcome
    notes: str = Field(default="", max_length=2000)


def connect():
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    return db


@asynccontextmanager
async def lifespan(_app):
    with closing(connect()) as db, db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS attempts (
                id INTEGER PRIMARY KEY, title TEXT NOT NULL, topic TEXT NOT NULL,
                outcome TEXT NOT NULL, notes TEXT NOT NULL, created_at TEXT NOT NULL
            )
        """)
    yield


app = FastAPI(lifespan=lifespan)


def key(title):
    return title.casefold()


def practice_plan(attempts, now):
    topics = {topic: {"topic": topic, "attempts": 0, "solo": 0} for topic in CATALOG}
    latest = {}
    for attempt in attempts:
        topic = attempt["topic"]
        stats = topics.setdefault(topic, {"topic": topic, "attempts": 0, "solo": 0})
        stats["attempts"] += 1
        stats["solo"] += attempt["outcome"] == "solo"
        latest.setdefault(key(attempt["title"]), attempt)

    def due(attempt):
        return datetime.fromisoformat(attempt["created_at"]) + timedelta(days=REVIEW_DAYS[attempt["outcome"]])

    reviews = sorted(latest.values(), key=due)
    due_reviews = [attempt for attempt in reviews if due(attempt) <= now]
    ranked_topics = sorted(
        topics.values(),
        key=lambda stats: (stats["attempts"] == 0,
                           stats["solo"] / max(stats["attempts"], 1),
                           -stats["attempts"]),
    )
    unseen = {topic: [title for title in titles if key(title) not in latest]
              for topic, titles in CATALOG.items()}
    new = [
        {"title": title, "topic": stats["topic"], "reason": "New problem"}
        for index in range(max(map(len, unseen.values())))
        for stats in ranked_topics
        for title in unseen.get(stats["topic"], [])[index:index + 1]
    ]
    queue = []

    def add_review(attempt):
        queue.append({
            "title": attempt["title"], "topic": attempt["topic"],
            "reason": "Due for review" if due(attempt) <= now else "Early review",
        })

    if due_reviews:
        add_review(due_reviews.pop(0))
    if new:
        queue.append(new.pop(0))
    for attempt in due_reviews:
        if len(queue) == 3:
            break
        add_review(attempt)
    for item in new:
        if len(queue) == 3:
            break
        queue.append(item)
    for attempt in reviews:
        if len(queue) == 3:
            break
        if all(key(item["title"]) != key(attempt["title"]) for item in queue):
            add_review(attempt)
    return {"topics": [stats for stats in ranked_topics if stats["attempts"]], "queue": queue}


@app.get("/api/dashboard")
def dashboard():
    with closing(connect()) as db:
        attempts = [dict(row) for row in db.execute("SELECT * FROM attempts ORDER BY id DESC")]
    return {"attempts": attempts, "patterns": list(CATALOG), **practice_plan(attempts, datetime.now(timezone.utc))}


@app.post("/api/attempts", status_code=201)
def create_attempt(attempt: Attempt):
    with closing(connect()) as db, db:
        db.execute(
            "INSERT INTO attempts (title, topic, outcome, notes, created_at) VALUES (?, ?, ?, ?, ?)",
            (attempt.title, attempt.topic, attempt.outcome, attempt.notes.strip(), datetime.now(timezone.utc).isoformat()),
        )
    return {"saved": True}


if (ROOT / "dist").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True))
