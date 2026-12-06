#!/bin/sh
# Replace placeholders with environment variables (avoids envsubst clobbering nginx $ vars)
sed -e "s|RENDER_PORT|${PORT:-10000}|g" \
    -e "s|RENDER_ADMIN_URL|${ADMIN_URL}|g" \
    -e "s|RENDER_GATEWAY_URL|${GATEWAY_URL}|g" \
    /etc/nginx/nginx-dashboard.conf.template > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
