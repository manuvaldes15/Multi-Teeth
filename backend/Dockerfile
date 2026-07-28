# ---- AUTH-HUB Backend (Laravel 13 / PHP 8.3) ----
FROM php:8.3-cli

# Dependencias del sistema + extensiones de PHP para PostgreSQL
RUN apt-get update && apt-get install -y \
        git unzip libpq-dev libzip-dev \
    && docker-php-ext-install pdo pdo_pgsql pgsql bcmath zip \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Composer
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

# Instala dependencias primero (mejor cache)
COPY composer.json composer.lock ./
RUN composer install --no-interaction --no-scripts --no-autoloader --prefer-dist

# Copia el resto del código
COPY . .
RUN composer dump-autoload --optimize

# Permisos de escritura para Laravel
RUN chmod -R ug+rwx storage bootstrap/cache

COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod +x /usr/local/bin/entrypoint.sh

EXPOSE 8000
ENTRYPOINT ["entrypoint.sh"]
