#!/bin/bash

# --- CAU HINH ---
APP_NAME="aac"
SERVER_USER="psserver"
SERVER_PASS="Abcd@2025!"
SERVER_IP="10.1.16.89"

REMOTE_PATH="/home/psserver/vgg-main-app/ps/$APP_NAME"
BACKUP_BASE="$REMOTE_PATH/backup"

# Ten thu muc sau khi anh go npm run build:vg (co the la dist hoac build)
BUILD_FOLDER="dist"
# ----------------

echo "=========================================================="
echo "DANG BUILD PROJECT (npm run build:vg)..."
echo "=========================================================="
npm run build:vg

if [ $? -ne 0 ]; then
    echo "LOI: Qua trinh build that bai. Vui long kiem tra lai code!"
    exit 1
fi


if [ ! -d "$BUILD_FOLDER" ]; then
    echo "LOI: Khong tim thay thu muc '$BUILD_FOLDER'. Anh da chay npm run build:vg chua?"
    exit 1
fi

echo "=========================================================="
echo "DANG DEPLOY LEN SERVER..."
echo "Thu muc hien tai: $REMOTE_PATH"
echo "Thu muc backup: $BACKUP_BASE/YYYYMMDD_HHMMSS"
echo "URL du kien: http://$SERVER_IP/ps/$APP_NAME/"
echo "=========================================================="

# Chuan bi lenh chay tren Server de backup truoc khi rsync
# Thiet lap SSH_ASKPASS de rsync khong can goi sshpass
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

# 1. Sao luu phien ban cu tren Server truoc khi rsync
echo "Dang sao luu va tao thư mục tren Server..."
ssh -o StrictHostKeyChecking=no "$SERVER_USER@$SERVER_IP" \
  "TS=\$(date +'%Y%m%d_%H%M%S'); \
   if [ -d '$REMOTE_PATH' ]; then \
     mkdir -p '$BACKUP_BASE/\$TS' && \
     find '$REMOTE_PATH' -mindepth 1 -maxdepth 1 -not -name 'backup' -exec cp -a {} '$BACKUP_BASE/\$TS/' \; 2>/dev/null || true; \
   fi; \
   mkdir -p '$REMOTE_PATH'"

# 2. Dong bo folder dist/ len Server
echo "Dang day folder dist/ len Server..."
rsync -avz --delete --progress \
  -e "ssh -o StrictHostKeyChecking=no" \
  --exclude 'backup' \
  "$BUILD_FOLDER/" "$SERVER_USER@$SERVER_IP:$REMOTE_PATH/"

echo "=========================================================="
echo "DEPLOY FRONTEND THANH CONG!"
echo "Xem Web tai: http://$SERVER_IP/ps/$APP_NAME/"
echo "=========================================================="
