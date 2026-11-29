#!/usr/bin/env bash
# Siteyi 5 dakikada bir GitHub'a baktırır: main'de frontend/ değiştiyse kendiliğinden günceller.
# Kurmak:   sudo bash /opt/yokatlas-admin/repo/frontend/otomatik-guncelleme-kur.sh
# Kaldırmak: sudo bash /opt/yokatlas-admin/repo/frontend/otomatik-guncelleme-kur.sh --kaldir
# Kayıtlar: journalctl -u unirota-site-guncelle --since today
set -euo pipefail

if [ "${1:-}" = "--kaldir" ]; then
  systemctl disable --now unirota-site-guncelle.timer 2>/dev/null || true
  rm -f /etc/systemd/system/unirota-site-guncelle.{service,timer}
  systemctl daemon-reload
  echo "Otomatik güncelleme kaldırıldı."
  exit 0
fi

BETIK="$(cd "$(dirname "$0")" && pwd)/guncelle-site.sh"

cat > /etc/systemd/system/unirota-site-guncelle.service <<EOF
[Unit]
Description=ÜniRota sitesini GitHub'dan güncelle
After=network-online.target docker.service

[Service]
Type=oneshot
ExecStart=/usr/bin/bash $BETIK --otomatik
EOF

cat > /etc/systemd/system/unirota-site-guncelle.timer <<EOF
[Unit]
Description=ÜniRota sitesi için 5 dakikada bir GitHub kontrolü

[Timer]
OnBootSec=2min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now unirota-site-guncelle.timer
systemctl list-timers unirota-site-guncelle.timer --no-pager
echo "Kuruldu. Kayıtlar: journalctl -u unirota-site-guncelle --since today"
