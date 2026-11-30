"""Workspace-wide analytics for operators listed in ADMIN_EMAILS."""

import uuid
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies import CurrentUser, DatabaseSession
from app.core.config import get_settings
from app.models.agent import Agent
from app.models.api_key import ApiKey
from app.models.chat import ChatSession, Message
from app.models.document import Document, DocumentStatus
from app.models.user import User
from app.schemas.admin import (
    AdminAgentRow,
    AdminOverview,
    AdminTotals,
    AdminUserRow,
    DailyPoint,
)

router = APIRouter(prefix="/admin", tags=["admin"])


async def require_admin(current_user: CurrentUser) -> User:
    if not get_settings().is_admin_email(current_user.email):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin access required")
    return current_user


AdminUser = Annotated[User, Depends(require_admin)]


async def _count(session: AsyncSession, statement: object) -> int:
    return int(await session.scalar(statement) or 0)  # type: ignore[call-overload]


async def _daily_counts(
    session: AsyncSession,
    created_at: object,
    since: datetime,
    *conditions: object,
) -> dict[date, int]:
    day = func.date(created_at)
    rows = await session.execute(
        select(day, func.count())
        .where(created_at >= since, *conditions)  # type: ignore[operator]
        .group_by(day)
    )
    counts: dict[date, int] = {}
    for raw_day, count in rows.all():
        parsed = raw_day if isinstance(raw_day, date) else date.fromisoformat(str(raw_day))
        counts[parsed] = int(count)
    return counts


@router.get("/overview", response_model=AdminOverview)
async def admin_overview(
    session: DatabaseSession,
    _: AdminUser,
    days: Annotated[int, Query(ge=7, le=90)] = 30,
    user_limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> AdminOverview:
    settings = get_settings()
    now = datetime.now(UTC)
    week_ago = now - timedelta(days=7)
    start_day = (now - timedelta(days=days - 1)).date()
    since = datetime.combine(start_day, datetime.min.time(), tzinfo=UTC)
    is_question = Message.role == "user"

    document_row = (
        await session.execute(
            select(
                func.count(Document.id),
                func.sum(case((Document.status == DocumentStatus.READY, 1), else_=0)),
                func.sum(case((Document.status == DocumentStatus.FAILED, 1), else_=0)),
                func.coalesce(func.sum(Document.chunk_count), 0),
            )
        )
    ).one()

    totals = AdminTotals(
        users=await _count(session, select(func.count()).select_from(User)),
        new_users_7d=await _count(
            session, select(func.count()).select_from(User).where(User.created_at >= week_ago)
        ),
        active_users_7d=await _count(
            session,
            select(func.count()).select_from(User).where(User.last_login_at >= week_ago),
        ),
        agents=await _count(session, select(func.count()).select_from(Agent)),
        documents=int(document_row[0] or 0),
        documents_ready=int(document_row[1] or 0),
        documents_failed=int(document_row[2] or 0),
        indexed_chunks=int(document_row[3] or 0),
        chat_sessions=await _count(session, select(func.count()).select_from(ChatSession)),
        questions=await _count(
            session, select(func.count()).select_from(Message).where(is_question)
        ),
        questions_7d=await _count(
            session,
            select(func.count())
            .select_from(Message)
            .where(is_question, Message.created_at >= week_ago),
        ),
        active_api_keys=await _count(
            session, select(func.count()).select_from(ApiKey).where(ApiKey.revoked.is_(False))
        ),
    )

    signups = await _daily_counts(session, User.created_at, since)
    questions = await _daily_counts(session, Message.created_at, since, is_question)
    documents = await _daily_counts(session, Document.created_at, since)
    daily = [
        DailyPoint(
            day=start_day + timedelta(days=offset),
            signups=signups.get(start_day + timedelta(days=offset), 0),
            questions=questions.get(start_day + timedelta(days=offset), 0),
            documents=documents.get(start_day + timedelta(days=offset), 0),
        )
        for offset in range(days)
    ]

    agent_counts = await _grouped(
        session, select(Agent.user_id, func.count()).group_by(Agent.user_id)
    )
    document_counts = await _grouped(
        session, select(Document.user_id, func.count()).group_by(Document.user_id)
    )
    question_counts = await _grouped(
        session,
        select(Message.user_id, func.count()).where(is_question).group_by(Message.user_id),
    )
    recent_users = (
        await session.scalars(select(User).order_by(User.created_at.desc()).limit(user_limit))
    ).all()
    users = [
        AdminUserRow(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            auth_provider=user.auth_provider,
            created_at=user.created_at,
            last_login_at=user.last_login_at,
            agents=agent_counts.get(user.id, 0),
            documents=document_counts.get(user.id, 0),
            questions=question_counts.get(user.id, 0),
            is_admin=settings.is_admin_email(user.email),
        )
        for user in recent_users
    ]

    agent_questions = await _grouped(
        session,
        select(ChatSession.agent_id, func.count(Message.id))
        .join(Message, Message.chat_session_id == ChatSession.id)
        .where(is_question)
        .group_by(ChatSession.agent_id),
    )
    agent_documents = await _grouped(
        session, select(Document.agent_id, func.count()).group_by(Document.agent_id)
    )
    agent_rows = (
        await session.execute(select(Agent, User.email).join(User, User.id == Agent.user_id))
    ).all()
    top_agents = sorted(
        (
            AdminAgentRow(
                id=agent.id,
                name=agent.name,
                owner_email=owner_email,
                llm_provider=agent.llm_provider,
                model=agent.model,
                documents=agent_documents.get(agent.id, 0),
                questions=agent_questions.get(agent.id, 0),
                created_at=agent.created_at,
            )
            for agent, owner_email in agent_rows
        ),
        key=lambda row: (row.questions, row.documents),
        reverse=True,
    )[:10]

    providers: dict[str, int] = defaultdict(int)
    for agent, _owner in agent_rows:
        providers[agent.llm_provider] += 1

    return AdminOverview(
        generated_at=now,
        totals=totals,
        daily=daily,
        users=users,
        top_agents=top_agents,
        providers=dict(providers),
    )


async def _grouped(session: AsyncSession, statement: object) -> dict[uuid.UUID, int]:
    rows = await session.execute(statement)  # type: ignore[call-overload]
    return {key: int(count) for key, count in rows.all()}
