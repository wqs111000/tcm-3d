#!/bin/sh
# Serve the built site on the local network. Stop with Ctrl-C.
cd "$(dirname "$0")" || exit 1
if [ ! -f dist/index.html ]; then
  echo '请先运行 npm ci && npm run build'
  exit 1
fi
echo '手机与本机连接同一 Wi-Fi，然后访问下方地址：'
for iface in en0 en1; do
  ip=$(ipconfig getifaddr "$iface" 2>/dev/null) || continue
  echo "http://$ip:3016/"
done
exec /usr/bin/python3 -m http.server 3016 --bind 0.0.0.0 --directory dist
