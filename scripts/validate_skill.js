#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
