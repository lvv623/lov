#!/bin/bash
# Installiert Nahfunk auf Raspberry Pi OS. Aufruf: sudo bash install.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Bitte mit sudo starten: sudo bash install.sh"; exit 1; }
hier="$(cd "$(dirname "$0")" && pwd)"

apt-get update
apt-get install -y python3 python3-numpy airspy rtl-sdr avahi-daemon

# Der Fernsehtreiber belegt sonst die RTL-SDR-Sticks
install -d /etc/modprobe.d /etc/udev/rules.d
printf 'blacklist dvb_usb_rtl28xxu\nblacklist rtl2832\nblacklist rtl2832_sdr\n' > /etc/modprobe.d/nahfunk.conf
modprobe -r dvb_usb_rtl28xxu 2>/dev/null || true
cat > /etc/udev/rules.d/59-nahfunk.rules <<'R'
SUBSYSTEM=="usb", ATTR{idVendor}=="1d50", ATTR{idProduct}=="60a1", MODE="0660", GROUP="plugdev"
SUBSYSTEM=="usb", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2832", MODE="0660", GROUP="plugdev"
SUBSYSTEM=="usb", ATTR{idVendor}=="0bda", ATTR{idProduct}=="2838", MODE="0660", GROUP="plugdev"
R
udevadm control --reload 2>/dev/null && udevadm trigger --subsystem-match=usb || true

install -d /opt/nahfunk/web
install -m 644 "$hier"/{nahfunk,detektor,quellen}.py /opt/nahfunk/
install -m 644 "$hier"/web/* /opt/nahfunk/web/
install -m 755 "$hier/nahfunk-wlan" /usr/local/bin/nahfunk-wlan
[ -e /etc/nahfunk.json ] || printf '{\n  "empfaenger": "auto"\n}\n' > /etc/nahfunk.json

getent group plugdev >/dev/null || groupadd --system plugdev
id nahfunk >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin nahfunk
usermod -aG plugdev nahfunk

cat > /etc/systemd/system/nahfunk.service <<'S'
[Unit]
Description=Nahfunk TETRA-Detektor
After=network.target

[Service]
ExecStart=/usr/bin/python3 /opt/nahfunk/nahfunk.py --port 80
User=nahfunk
SupplementaryGroups=plugdev
AmbientCapabilities=CAP_NET_BIND_SERVICE
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
S
systemctl daemon-reload
systemctl enable nahfunk
systemctl restart nahfunk

echo
echo "Fertig. Am Handy im selben WLAN öffnen: http://$(hostname).local"
echo "oder http://$(hostname -I | awk '{print $1}')"
