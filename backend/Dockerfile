FROM python:3.12-slim

WORKDIR /app

# Build context is repo root (set in docker-compose.yml).
# All COPY paths are relative to the repo root.
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY backend/app ./app

# Copy dataset so seed_service.py can find scenario_cashflow_problem.csv at startup.
# seed_service.py resolves DATASET_PATH as /app/dataset/scenario_cashflow_problem.csv
COPY dataset ./dataset

EXPOSE 8010

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8010"]
