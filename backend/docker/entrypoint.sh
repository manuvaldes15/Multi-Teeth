#!/usr/bin/env bash
set -e

echo "⏳ Esperando a PostgreSQL en ${DB_HOST}:${DB_PORT}..."
until php -r "exit(@fsockopen(getenv('DB_HOST'), (int)getenv('DB_PORT')) ? 0 : 1);" 2>/dev/null; do
  sleep 2
done
echo "✅ PostgreSQL disponible."

# Genera APP_KEY si no existe
if [ -z "${APP_KEY}" ] && ! grep -q "^APP_KEY=base64" .env 2>/dev/null; then
  php artisan key:generate --force
fi

echo "🗄️  Ejecutando migraciones..."
php artisan migrate --force

echo "🌱 Cargando datos iniciales (seed)..."
php artisan db:seed --force

echo "🔗 Enlazando almacenamiento público..."
php artisan storage:link || true

php artisan config:clear

echo "🚀 Iniciando API en 0.0.0.0:8000"
exec php artisan serve --host=0.0.0.0 --port=8000
