#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="071"
SKILL_SLUG="sql-clickhouse-duckdb-olap"
REPO_URL="https://github.com/vbc-official/sql-clickhouse-duckdb-olap.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Engine Choice" "DuckDB (embedded/in-process/Parquet) vs ClickHouse (distributed/server OLAP)."
  printf '  - %s: %s\n' "Event Schema & Volume" "Columns, daily row volume, and retention window."
  printf '  - %s: %s\n' "Core Analytical Queries" "Top dashboards, filters, group-bys, and funnel/window queries."
  printf '  - %s: %s\n' "Ingestion Source" "Kafka, CDC from Postgres, or S3 Parquet batch files."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout."
  printf '%s\n' "2. [ ] Batched ingestion or CDC/Kafka pipeline specification."
  printf '%s\n' "3. [ ] Incremental Materialized View for high-frequency dashboard rollups."
  printf '%s\n' "4. [ ] Query plan verification showing granule/row-group pruning."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
