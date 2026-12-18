# Fast Analytical Workloads with DuckDB and ClickHouse Schemas (Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas)

> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-clickhouse-duckdb-olap` | **License:** MIT

- **EN:** Designs columnar OLAP schemas and ingestion patterns for DuckDB (embedded/Parquet analytics) and ClickHouse (MergeTree ordering keys, TTLs, and materialized views).
- **VI:** **Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas** - Thiết kế schema OLAP dạng cột và luồng nạp dữ liệu cho DuckDB (phân tích nhúng/Parquet) và ClickHouse (khóa sắp xếp MergeTree, TTL và materialized views).

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Fast Analytical Workloads with DuckDB and ClickHouse Schemas** (**Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Offloading heavy analytical aggregations, event funnels, or Parquet queries from OLTP PostgreSQL/MySQL.
- Designing ClickHouse MergeTree tables, ORDER BY sort keys, and incremental Materialized Views.
- Running fast local or serverless SQL analytics directly over Parquet/CSV files in S3 using DuckDB.

**Sample Prompts (EN / VI):**
- *"Use `sql-clickhouse-duckdb-olap` to execute Fast Analytical Workloads with DuckDB and ClickHouse Schemas for my current project."*
- *"Áp dụng skill `sql-clickhouse-duckdb-olap` (Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Fast Analytical Workloads with DuckDB and ClickHouse Schemas."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- Columnar engines achieve 10-100x speedups by reading only referenced columns, compressing runs, and vectorizing execution.
- In ClickHouse, the MergeTree ORDER BY key defines physical data sorting and sparse primary index granularity; design it from most-filtered low-cardinality columns to high-cardinality/time.
- Avoid single-row inserts and frequent row-level mutations (ALTER TABLE ... UPDATE/DELETE) in columnar OLAP stores; batch writes and use append/TTL patterns.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Engine Choice** | DuckDB (embedded/in-process/Parquet) vs ClickHouse (distributed/server OLAP). |
| **Event Schema & Volume** | Columns, daily row volume, and retention window. |
| **Core Analytical Queries** | Top dashboards, filters, group-bys, and funnel/window queries. |
| **Ingestion Source** | Kafka, CDC from Postgres, or S3 Parquet batch files. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Engine Choice": "<DuckDB (embedded/in-process/Parquet) vs ClickHou>",
  "Event Schema & Volume": "<Columns, daily row volume, and retention window.>",
  "Core Analytical Queries": "<Top dashboards, filters, group-bys, and funnel/w>",
  "Ingestion Source": "<Kafka, CDC from Postgres, or S3 Parquet batch fi>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

### Step 1: Design Wide, Denormalized Fact Tables
  - Flatten frequently joined dimension attributes into the fact table to eliminate expensive runtime distributed joins.
  - Use LowCardinality(String) in ClickHouse for repeated string dimensions (country, status, event_name) to cut RAM and speed up GROUP BY.

### Step 2: Choose ClickHouse MergeTree ORDER BY and Partition Keys
  - Set PARTITION BY toYYYYMM(ts) (monthly or weekly; never high-cardinality keys like user_id) to bound active parts.
  - Order the sorting key ORDER BY (tenant_id, event_type, toStartOfHour(ts), user_id) from coarsest common filter to finest.

### Step 3: Configure Batch Ingestion and Materialized Views
  - Batch inserts into chunks of 10,000-100,000 rows (or use ClickHouse async_insert) to prevent 'Too many parts' errors.
  - Create AggregatingMergeTree / SummingMergeTree Materialized Views for sub-second dashboard rollups.

### Step 4: Optimize DuckDB Parquet Queries
  - Partition Parquet files by date/tenant on S3/disk with 100 MB - 1 GB row-group/file sizes so DuckDB prunes files via Hive partitioning and min/max statistics.
  - Use DuckDB memory_limit and threads settings appropriately in shared or serverless containers.

### Step 5: Set Automated TTLs and Verify Query Plans
  - Attach ClickHouse TTL ts + INTERVAL 90 DAY DELETE (or TO VOLUME 'cold') for automated lifecycle management.
  - Inspect EXPLAIN indexes = 1 in ClickHouse or EXPLAIN ANALYZE in DuckDB to confirm granule/row-group pruning.

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- ClickHouse Insert Rule: Target >= 10,000 rows per batch or enable async_insert = 1; never stream 1-row synchronous INSERTs.
- Sort Key Rule: Put low-cardinality equality filter columns before timestamp/high-cardinality columns in MergeTree ORDER BY.
- Parquet Rule: Avoid thousands of tiny < 1 MB Parquet files; compact into ~128-512 MB files for optimal DuckDB/S3 scan throughput.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Partitioning a ClickHouse table by user_id or day across 10 years, creating tens of thousands of parts and crashing merges.
- [!] Running thousands of 1-row INSERTs per second into ClickHouse without async_insert, triggering 'Too many parts' rejections.
- [!] Using ReplacingMergeTree and forgetting FINAL or argMax aggregation when querying, returning un-deduplicated rows.

### Verification Checklist
- [ ] Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout.
- [ ] Batched ingestion or CDC/Kafka pipeline specification.
- [ ] Incremental Materialized View for high-frequency dashboard rollups.
- [ ] Query plan verification showing granule/row-group pruning.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/sql-clickhouse-duckdb-olap.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\sql-clickhouse-duckdb-olap` (Windows) or `~/.gemini/config/plugins/sql-clickhouse-duckdb-olap` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/sql-clickhouse-duckdb-olap/` into `.agents/skills/sql-clickhouse-duckdb-olap` or `.claude/skills/sql-clickhouse-duckdb-olap`.

### Repository Layout / Cấu trúc tệp
```text
sql-clickhouse-duckdb-olap/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/sql-clickhouse-duckdb-olap/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
