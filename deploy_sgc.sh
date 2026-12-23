#!/bin/bash
set -e

# Chuyen ve thu muc chua script de chay npm run build:sgc chuan xac
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# --- CAU HINH SGC ---
APP_NAME="aac"
SERVER_USER="sgcsaicp01"
SERVER_PASS="123456789"
SERVER_IP="10.17.1.111"

REMOTE_PATH="/var/www/html/ps/$APP_NAME"
BACKUP_BASE="$REMOTE_PATH/backup"

# Ten thu muc sau khi chay npm run build:sgc
BUILD_FOLDER="dist"
# --------------------

echo "=========================================================="
echo "DANG BUILD PROJECT (npm run build:sgc)..."
echo "=========================================================="
npm run build:sgc

if [ ! -d "$BUILD_FOLDER" ]; then
    echo "LOI: Khong tim thay thu muc '$BUILD_FOLDER' sau khi build!"
    exit 1
fi

echo "=========================================================="
echo "DANG DEPLOY SGC LEN SERVER..."
echo "Server: $SERVER_USER@$SERVER_IP"
echo "Thu muc hien tai: $REMOTE_PATH"
echo "Thu muc backup: $BACKUP_BASE/YYYYMMDD_HHMMSS"
echo "URL du kien: http://$SERVER_IP/ps/$APP_NAME/home"
echo "=========================================================="

# Thiet lap SSH_ASKPASS de ssh/rsync tu dong nhap mat khau (khong can sshpass)
ASKPASS_TMP=$(mktemp /tmp/ssh_pass_XXXXXX.sh)
cat << EOF > "$ASKPASS_TMP"
#!/bin/sh
echo "$SERVER_PASS"
EOF
chmod +x "$ASKPASS_TMP"

export SSH_ASKPASS="$ASKPASS_TMP"
export SSH_ASKPASS_REQUIRE="force"
export DISPLAY=":0"

cleanup() {
    rm -f "$ASKPASS_TMP"
}
trap cleanup EXIT

# 1. Sao luu phien ban cu tren Server ra folder YYYYMMDD_HHMMSS truoc khi rsync
echo "Dang sao luu phien ban cu tren Server..."
ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_IP" \
  "TS=\$(date +'%Y%m%d_%H%M%S'); \
   if [ -d '$REMOTE_PATH' ] && [ -n \"\$(find '$REMOTE_PATH' -mindepth 1 -maxdepth 1 -not -name 'backup' -print -quit)\" ]; then \
     mkdir -p '$BACKUP_BASE/\$TS' && \
     find '$REMOTE_PATH' -mindepth 1 -maxdepth 1 -not -name 'backup' -exec cp -a {} '$BACKUP_BASE/\$TS/' \; && \
     echo \"Da backup phien ban cu vao: $BACKUP_BASE/\$TS\"; \
   else \
     echo \"Chua co ban cu de backup, tao thu muc moi...\"; \
   fi; \
   mkdir -p '$REMOTE_PATH'"

# 2. Dong bo folder dist/ moi len Server (giu lai thu muc backup)
echo "Dang rsync folder $BUILD_FOLDER/ len Server..."
rsync -avz --delete --progress \
  -e "ssh -o StrictHostKeyChecking=no" \
  --exclude 'backup' \
  "$BUILD_FOLDER/" "$SERVER_USER@$SERVER_IP:$REMOTE_PATH/"

echo "=========================================================="
echo "DEPLOY FRONTEND SGC THANH CONG!"
echo "Xem Web tai: http://$SERVER_IP/ps/$APP_NAME/home"
echo "=========================================================="
