# ==============================================================================
# Stage 1: Build Frontend Assets (React + Vite)
# ==============================================================================
FROM node:22-alpine AS frontend

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY vite.config.js ./
COPY resources ./resources
COPY public ./public

# Vite bakes VITE_* variables at build time
ARG VITE_APP_NAME="SmartEnroll"
ARG VITE_RECAPTCHA_SITE_KEY=""
ARG VITE_REVERB_APP_KEY=""
ARG VITE_REVERB_HOST="localhost"
ARG VITE_REVERB_PORT="8000"
ARG VITE_REVERB_SCHEME="http"

ENV VITE_APP_NAME=${VITE_APP_NAME} \
    VITE_RECAPTCHA_SITE_KEY=${VITE_RECAPTCHA_SITE_KEY} \
    VITE_REVERB_APP_KEY=${VITE_REVERB_APP_KEY} \
    VITE_REVERB_HOST=${VITE_REVERB_HOST} \
    VITE_REVERB_PORT=${VITE_REVERB_PORT} \
    VITE_REVERB_SCHEME=${VITE_REVERB_SCHEME}

RUN npm run build

# ==============================================================================
# Stage 2: PHP 8.3-FPM Application Runtime (App, Queue, Scheduler, Reverb)
# ==============================================================================
FROM php:8.3-fpm-bookworm AS app

WORKDIR /var/www/html

# Install minimal runtime utilities
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    git \
    unzip \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Install required PHP extensions (includes phpredis, gd, zip, intl, pcntl, opcache)
COPY --from=mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/
RUN install-php-extensions \
    pdo_mysql \
    mbstring \
    exif \
    pcntl \
    bcmath \
    gd \
    zip \
    intl \
    opcache \
    redis \
    sockets

# Copy Composer binary
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Install production PHP dependencies first for better layer caching
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --prefer-dist --no-scripts --no-autoloader

# Copy application code and compiled Vite assets
COPY . .
COPY --from=frontend /app/public/build ./public/build

# Ensure writable cache dirs, generate optimized autoloader, and discover packages
RUN mkdir -p storage/framework/cache/data \
    storage/framework/sessions \
    storage/framework/views \
    storage/logs \
    bootstrap/cache \
    && composer dump-autoload --optimize --no-dev \
    && php artisan package:discover --ansi \
    && chown -R www-data:www-data storage bootstrap/cache

# Apply custom PHP, OPcache, and PHP-FPM pool configs
COPY docker/php/php.ini /usr/local/etc/php/conf.d/99-smartenroll.ini
COPY docker/php/www.conf /usr/local/etc/php-fpm.d/zz-smartenroll.conf

# Install entrypoint and strip Windows CRLF line endings automatically
COPY docker/entrypoint.sh /usr/local/bin/entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/entrypoint.sh && chmod +x /usr/local/bin/entrypoint.sh

ENV XDG_CONFIG_HOME=/tmp

EXPOSE 9000

ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
CMD ["php-fpm"]

# ==============================================================================
# Stage 3: Nginx Web Server with Baked Static & Vite Assets
# ==============================================================================
FROM nginx:1.27-alpine AS web

COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=app /var/www/html/public /var/www/html/public

EXPOSE 80