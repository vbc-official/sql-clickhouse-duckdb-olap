#!/usr/bin/env python3
"""Python runner and input validator for sql-clickhouse-duckdb-olap."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "071",
  "slug": "sql-clickhouse-duckdb-olap",
  "title": "Fast Analytical Workloads with DuckDB and ClickHouse Schemas",
  "description": "Designs columnar OLAP schemas and ingestion patterns for DuckDB (embedded/Parquet analytics) and ClickHouse (MergeTree ordering keys, TTLs, and materialized views).",
  "category": "Database & SQL Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Engine Choice",
      "detail": "DuckDB (embedded/in-process/Parquet) vs ClickHouse (distributed/server OLAP)."
    },
    {
      "field": "Event Schema & Volume",
      "detail": "Columns, daily row volume, and retention window."
    },
    {
      "field": "Core Analytical Queries",
      "detail": "Top dashboards, filters, group-bys, and funnel/window queries."
    },
    {
      "field": "Ingestion Source",
      "detail": "Kafka, CDC from Postgres, or S3 Parquet batch files."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Design Wide, Denormalized Fact Tables",
      "actions": [
        "Flatten frequently joined dimension attributes into the fact table to eliminate expensive runtime distributed joins.",
        "Use LowCardinality(String) in ClickHouse for repeated string dimensions (country, status, event_name) to cut RAM and speed up GROUP BY."
      ]
    },
    {
      "stepTitle": "Choose ClickHouse MergeTree ORDER BY and Partition Keys",
      "actions": [
        "Set PARTITION BY toYYYYMM(ts) (monthly or weekly; never high-cardinality keys like user_id) to bound active parts.",
        "Order the sorting key ORDER BY (tenant_id, event_type, toStartOfHour(ts), user_id) from coarsest common filter to finest."
      ]
    },
    {
      "stepTitle": "Configure Batch Ingestion and Materialized Views",
      "actions": [
        "Batch inserts into chunks of 10,000-100,000 rows (or use ClickHouse async_insert) to prevent 'Too many parts' errors.",
        "Create AggregatingMergeTree / SummingMergeTree Materialized Views for sub-second dashboard rollups."
      ]
    },
    {
      "stepTitle": "Optimize DuckDB Parquet Queries",
      "actions": [
        "Partition Parquet files by date/tenant on S3/disk with 100 MB - 1 GB row-group/file sizes so DuckDB prunes files via Hive partitioning and min/max statistics.",
        "Use DuckDB memory_limit and threads settings appropriately in shared or serverless containers."
      ]
    },
    {
      "stepTitle": "Set Automated TTLs and Verify Query Plans",
      "actions": [
        "Attach ClickHouse TTL ts + INTERVAL 90 DAY DELETE (or TO VOLUME 'cold') for automated lifecycle management.",
        "Inspect EXPLAIN indexes = 1 in ClickHouse or EXPLAIN ANALYZE in DuckDB to confirm granule/row-group pruning."
      ]
    }
  ],
  "rules": [
    "ClickHouse Insert Rule: Target >= 10,000 rows per batch or enable async_insert = 1; never stream 1-row synchronous INSERTs.",
    "Sort Key Rule: Put low-cardinality equality filter columns before timestamp/high-cardinality columns in MergeTree ORDER BY.",
    "Parquet Rule: Avoid thousands of tiny < 1 MB Parquet files; compact into ~128-512 MB files for optimal DuckDB/S3 scan throughput."
  ],
  "pitfalls": [
    "Partitioning a ClickHouse table by user_id or day across 10 years, creating tens of thousands of parts and crashing merges.",
    "Running thousands of 1-row INSERTs per second into ClickHouse without async_insert, triggering 'Too many parts' rejections.",
    "Using ReplacingMergeTree and forgetting FINAL or argMax aggregation when querying, returning un-deduplicated rows."
  ],
  "checklist": [
    "Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout.",
    "Batched ingestion or CDC/Kafka pipeline specification.",
    "Incremental Materialized View for high-frequency dashboard rollups.",
    "Query plan verification showing granule/row-group pruning."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def export_markdown_report(payload: Dict[str, Any], out_path: Path) -> None:
    """Write a complete Markdown audit and checklist report to disk."""
    validation = validate_payload(payload)
    sections = [
        render_runbook(payload),
        "",
        "## Readiness Assessment",
        f"- Ready: {validation['ready']}",
        f"- Readiness Score: {validation['readinessPercent']}%",
        f"- Missing Fields: {', '.join(validation['missingFields']) or 'None'}",
        "",
        "## Key Rules & Guardrails",
    ]
    for rule in SKILL_SPEC["rules"]:
        sections.append(f"- {rule}")
    sections.append("")
    sections.append("## Common Pitfalls")
    for pitfall in SKILL_SPEC["pitfalls"]:
        sections.append(f"- {pitfall}")
    out_path.write_text("\n".join(sections) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
