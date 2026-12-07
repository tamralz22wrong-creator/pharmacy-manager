# Production-ish image for running the pharmacy system on a small server.
# The React app is built in a first stage, then served by Django.
FROM node:20-alpine AS ui
WORKDIR /ui
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DJANGO_DEBUG=0
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt gunicorn
COPY backend/ backend/
COPY --from=ui /ui/dist frontend/dist
RUN mkdir -p backend/backups
WORKDIR /app/backend
EXPOSE 8000
RUN mkdir -p /data
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py collectstatic --noinput >/dev/null 2>&1 || true; gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2 --timeout 60"]
