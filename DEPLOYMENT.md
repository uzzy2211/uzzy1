# FINBLACKBOX AI — Staging & Production Deployment Guide

## 1. Environment Configuration
Create a `.env` file (never commit `.env` to Git) with production values:
```env
DATABASE_URL=postgresql+psycopg2://postgres:YOUR_STRONG_PASSWORD@db:5432/finblackbox
USE_SQLITE_FALLBACK=false
JWT_SECRET_KEY=YOUR_64_CHAR_RANDOM_SECRET
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=720
GEMINI_API_KEY=YOUR_GEMINI_KEY
CORS_ORIGINS=https://staging.yourdomain.com
```

## 2. Docker Staging Deployment
```bash
docker compose up -d --build
```
- Frontend: `http://localhost` (Nginx proxying `/api` and `/ws` to `backend:8010`)
- Backend API & Docs: `http://localhost:8010/docs`

## 3. Database Backup & Restoration (PostgreSQL)
**Backup:**
```bash
docker compose exec db pg_dump -U postgres finblackbox > backup_$(date +%F).sql
```
**Restore:**
```bash
cat backup_YYYY-MM-DD.sql | docker compose exec -T db psql -U postgres finblackbox
```

## 4. Secret Hygiene
Ensure `.gitignore` excludes `.env`, `*.db`, `backend/.venv/`, and `frontend/node_modules/`.
