#!/bin/sh
set -e

STORAGE_DIRS="
/var/www/html/storage
/var/www/html/storage/app
/var/www/html/storage/app/private
/var/www/html/storage/app/private/students
/var/www/html/storage/app/private/backups
/var/www/html/storage/app/public
/var/www/html/storage/framework
/var/www/html/storage/framework/cache
/var/www/html/storage/framework/cache/data
/var/www/html/storage/framework/sessions
/var/www/html/storage/framework/testing
/var/www/html/storage/framework/views
/var/www/html/storage/logs
/var/www/html/bootstrap/cache
"

# Ensure all required Laravel storage & private directories exist inside the mounted volume
mkdir -p $STORAGE_DIRS

# Apply ownership & permissions to core directories only (avoids slow recursive scans on large upload volumes)
chown www-data:www-data $STORAGE_DIRS
chmod 775 $STORAGE_DIRS

# Cache Laravel config/routes/views in production once APP_KEY is set
if [ "${APP_ENV:-production}" = "production" ] && [ -n "${APP_KEY:-}" ]; then
    su -s /bin/sh www-data -c "php artisan optimize" || true
fi

# Run php-fpm as root (it spawns workers as www-data), and run artisan workers as www-data
if [ "$1" = "php-fpm" ]; then
    exec "$@"
else
    exec su -s /bin/sh www-data -c "$*"
fi