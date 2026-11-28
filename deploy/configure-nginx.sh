#!/usr/bin/env bash
# Run as root after the application responds on 127.0.0.1:3017.
set -euo pipefail
[[ "$(id -u)" == 0 ]] || { echo "Run: sudo bash /opt/apps/pankhamhom/deploy/configure-nginx.sh"; exit 1; }
source_config=/opt/apps/pankhamhom/deploy/pankhamhom.nginx.conf
target_config=/etc/nginx/sites-available/pankhamhom.rattanan.dev
enabled_config=/etc/nginx/sites-enabled/pankhamhom.rattanan.dev
backup_dir=/opt/apps/pankhamhom-private/backups
install -d -m 700 "$backup_dir"
# Preserve a previous domain config. Never overwrite a TLS-enabled one on rerun.
if [[ -f "$target_config" ]] && grep -q 'ssl_certificate' "$target_config"; then
  nginx -t
  echo "Existing TLS configuration retained."
  exit 0
fi
if [[ -f "$target_config" ]]; then
  cp -p "$target_config" "$backup_dir/nginx-before-$(date -u +%Y%m%dT%H%M%SZ).conf"
fi
install -m 644 "$source_config" "$target_config"
if [[ ! -e "$enabled_config" ]]; then ln -s "$target_config" "$enabled_config"; fi
nginx -t
systemctl reload nginx
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email --redirect -d pankhamhom.rattanan.dev
nginx -t
systemctl reload nginx
systemctl is-enabled certbot.timer
echo "Configured Nginx and HTTPS for pankhamhom.rattanan.dev."
