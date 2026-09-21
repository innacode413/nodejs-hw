#!/usr/bin/env bash
# MySQL snapshot: dumps the whole shop database (schema + real test data) with mysqldump.
# Usage: bash scripts/dump.sh
set -euo pipefail

# shellcheck disable=SC1091
source .env

OUT_DIR="snapshots/mysql"
mkdir -p "$OUT_DIR"

DUMP_BIN="$(command -v mysqldump || command -v mariadb-dump)"

"$DUMP_BIN" \
  --host="${MYSQL_HOST:-127.0.0.1}" \
  --port="${MYSQL_PORT:-3306}" \
  --user="${MYSQL_USER:-root}" \
  ${MYSQL_PASSWORD:+--password="$MYSQL_PASSWORD"} \
  --routines --triggers --single-transaction \
  "${MYSQL_DATABASE:-shop_db}" > "$OUT_DIR/shop_db_dump.sql"

echo "MySQL dump written to $OUT_DIR/shop_db_dump.sql ($(wc -l < "$OUT_DIR/shop_db_dump.sql") lines)"
