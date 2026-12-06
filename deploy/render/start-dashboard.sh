#!/bin/sh
# Render's fromService hostport gives "host:port" without a scheme.
# Nginx proxy_pass needs http:// prefix.
ADMIN="${ADMIN_URL}"
GATEWAY="${GATEWAY_URL}"

# Add https:// if no scheme present (Render public URLs use HTTPS)
case "$ADMIN" in
  http://*|https://*) ;;
  *) ADMIN="https://${ADMIN}" ;;
esac
case "$GATEWAY" in
  http://*|https://*) ;;
  *) GATEWAY="https://${GATEWAY}" ;;
esac

sed -e "s|RENDER_PORT|${PORT:-10000}|g" \
    -e "s|RENDER_ADMIN_URL|${ADMIN}|g" \
    -e "s|RENDER_GATEWAY_URL|${GATEWAY}|g" \
    /etc/nginx/nginx-dashboard.conf.template > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
