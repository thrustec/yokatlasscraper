#!/usr/bin/env bash
# ÜniRota sitesini GitHub'daki (main) son sürüme günceller.
# Sunucuda Node gerekmez: site geçici bir Node kutusunda (Docker) derlenir ve
# Caddy'nin sunduğu klasöre (/srv/unirota/dist) konur. Eski hâli dist.onceki'de saklanır.
#
# Elle:        sudo bash /opt/yokatlas-admin/repo/frontend/guncelle-site.sh
# Otomatik:    sudo bash /opt/yokatlas-admin/repo/frontend/guncelle-site.sh --otomatik
#              (yalnız frontend/ değiştiyse derler; 5 dakikalık zamanlayıcı bunu çağırır)
# Geri almak:  sudo bash /opt/yokatlas-admin/repo/frontend/guncelle-site.sh --geri-al
set -euo pipefail

KOK="$(cd "$(dirname "$0")/.." && pwd)"          # deponun kökü
HEDEF="${UNIROTA_SITE_ROOT:-/srv/unirota/dist}"  # Caddy'nin sunduğu klasör
ONCEKI="$(dirname "$HEDEF")/dist.onceki"
DAMGA="$(dirname "$HEDEF")/.son-derleme"        # en son derlenen commit
KILIT="/tmp/unirota-guncelle.lock"
NODE_IMAJ="node:22-slim"

# Site canlı veriyi Emre'nin API'sinden okur (aynı alan adı, 20000 satırlık sayfa).
VITE_AYAR=(-e VITE_API_MODE=gercek -e VITE_API_URL= -e VITE_API_SAYFA=20000)

kopyala() { # $1 kaynak klasör -> HEDEF (klasörün kendisi kalır, Caddy ona bağlı)
  find "$HEDEF" -mindepth 1 -delete
  cp -a "$1"/. "$HEDEF"/
}

if [ "${1:-}" = "--geri-al" ]; then
  [ -d "$ONCEKI" ] || { echo "Saklanmış önceki sürüm yok ($ONCEKI)."; exit 1; }
  kopyala "$ONCEKI"
  echo "Site önceki sürüme döndü."
  exit 0
fi

exec 9>"$KILIT"
flock -n 9 || { echo "Başka bir güncelleme sürüyor."; exit 0; }

cd "$KOK"
OTO=0; [ "${1:-}" = "--otomatik" ] && OTO=1

if [ $OTO = 1 ]; then
  git fetch -q origin main
  YENI=$(git rev-parse origin/main)
  ESKI=$(cat "$DAMGA" 2>/dev/null || echo "")
  if [ -n "$ESKI" ] && { [ "$YENI" = "$ESKI" ] || git diff --quiet "$ESKI" "$YENI" -- frontend; }; then
    echo "$YENI" > "$DAMGA"   # frontend değişmedi, derlemeye gerek yok
    exit 0
  fi
fi

echo "GitHub'dan son kod alınıyor..."
git pull --ff-only -q
COMMIT=$(git rev-parse HEAD)

GECICI=$(mktemp -d /tmp/unirota-derleme.XXXXXX)
trap 'rm -rf "$GECICI"' EXIT
cp -a frontend/. "$GECICI"/
rm -rf "$GECICI"/node_modules "$GECICI"/dist "$GECICI"/public/veri "$GECICI"/.env.local

echo "Site derleniyor (birkaç dakika sürebilir)..."
if ! docker run --rm "${VITE_AYAR[@]}" \
  -v "$GECICI":/app -v unirota-npm-onbellek:/root/.npm -w /app \
  "$NODE_IMAJ" sh -c "npm ci --no-audit --no-fund --loglevel=error && npm run build" \
  || [ ! -f "$GECICI"/dist/index.html ]; then
  echo "Derleme başarısız, site değiştirilmedi."
  exit 1
fi

echo "Yeni sürüm yerleştiriliyor..."
mkdir -p "$HEDEF"
rm -rf "$ONCEKI"; cp -a "$HEDEF" "$ONCEKI"
kopyala "$GECICI"/dist
chmod -R a+rX "$HEDEF"
echo "$COMMIT" > "$DAMGA"

echo
echo "Site güncellendi: $(git log -1 --format='%h %s (%an, %cr)')"
echo "Geri almak için: sudo bash $KOK/frontend/guncelle-site.sh --geri-al"
