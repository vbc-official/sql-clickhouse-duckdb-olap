import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
