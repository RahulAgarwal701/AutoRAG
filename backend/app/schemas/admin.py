import uuid
from datetime import date, datetime

from pydantic import BaseModel


class AdminTotals(BaseModel):
    users: int
    new_users_7d: int
    active_users_7d: int
    agents: int
    documents: int
    documents_ready: int
    documents_failed: int
    indexed_chunks: int
    chat_sessions: int
    questions: int
    questions_7d: int
    active_api_keys: int


class DailyPoint(BaseModel):
    day: date
    signups: int
    questions: int
    documents: int


class AdminUserRow(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str | None
    auth_provider: str
    created_at: datetime
    last_login_at: datetime | None
    agents: int
    documents: int
    questions: int
    is_admin: bool


class AdminAgentRow(BaseModel):
    id: uuid.UUID
    name: str
    owner_email: str
    llm_provider: str
    model: str
    documents: int
    questions: int
    created_at: datetime


class AdminOverview(BaseModel):
    generated_at: datetime
    totals: AdminTotals
    daily: list[DailyPoint]
    users: list[AdminUserRow]
    top_agents: list[AdminAgentRow]
    providers: dict[str, int]
