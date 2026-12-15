FROM node:22-bookworm-slim AS frontend-build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.js ./
COPY src/ ./src/
COPY public/ ./public/

ARG VITE_YMAPS_API_KEY=""
RUN npm run build
FROM python:3.12-slim-bookworm AS backend

ENV DJANGO_SETTINGS_MODULE=config.docker_settings \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app/backend

COPY docker/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt \
    && mkdir -p /app/staticfiles \
    && chown 10001:10001 /app/staticfiles

COPY --chown=10001:10001 backend/ ./
COPY --chown=10001:10001 scripts/ /app/scripts/
COPY --chown=10001:10001 public/data/regions.json /app/public/data/regions.json
COPY --chown=10001:10001 src/data/region-associations.json /app/src/data/region-associations.json
COPY --chown=10001:10001 docker/django_settings.py ./config/docker_settings.py
COPY --chown=10001:10001 docker/bootstrap.py ./config/docker_bootstrap.py
USER 10001:10001
EXPOSE 8000
CMD ["sh", "-c", "python -m config.docker_bootstrap && exec gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 2 --threads 2 --timeout 300"]
FROM nginx:stable-alpine AS frontend

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --chown=nginx:nginx --from=frontend-build /app/dist/ /usr/share/nginx/html/