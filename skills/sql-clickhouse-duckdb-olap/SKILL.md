---
name: sql-clickhouse-duckdb-olap
description: >-
  Use when: Offloading heavy analytical aggregations, event funnels, or Parquet queries from OLTP PostgreSQL/MySQL. Designs columnar OLAP schemas and ingestion patterns for DuckDB (embedded/Parquet analytics) and ClickHouse (MergeTree ordering keys, TTLs, and materialized views). Produces: Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout. | Kích hoạt khi cần: Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas - Thiết kế schema OLAP dạng cột và luồng nạp dữ liệu cho DuckDB (phân tích nhúng/Parquet) và ClickHouse (khóa sắp xếp MergeTree, TTL và materialized views)..
---

# Fast Analytical Workloads with DuckDB and ClickHouse Schemas (Tác vụ Phân tích Tốc độ Cao với DuckDB và ClickHouse Schemas)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-clickhouse-duckdb-olap`
> **VI Summary:** Thiết kế schema OLAP dạng cột và luồng nạp dữ liệu cho DuckDB (phân tích nhúng/Parquet) và ClickHouse (khóa sắp xếp MergeTree, TTL và materialized views).

## 1. When to Use / Khi nào kích hoạt
- Offloading heavy analytical aggregations, event funnels, or Parquet queries from OLTP PostgreSQL/MySQL.
- Designing ClickHouse MergeTree tables, ORDER BY sort keys, and incremental Materialized Views.
- Running fast local or serverless SQL analytics directly over Parquet/CSV files in S3 using DuckDB.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- Columnar engines achieve 10-100x speedups by reading only referenced columns, compressing runs, and vectorizing execution.
- In ClickHouse, the MergeTree ORDER BY key defines physical data sorting and sparse primary index granularity; design it from most-filtered low-cardinality columns to high-cardinality/time.
- Avoid single-row inserts and frequent row-level mutations (ALTER TABLE ... UPDATE/DELETE) in columnar OLAP stores; batch writes and use append/TTL patterns.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Engine Choice** | DuckDB (embedded/in-process/Parquet) vs ClickHouse (distributed/server OLAP). |
| **Event Schema & Volume** | Columns, daily row volume, and retention window. |
| **Core Analytical Queries** | Top dashboards, filters, group-bys, and funnel/window queries. |
| **Ingestion Source** | Kafka, CDC from Postgres, or S3 Parquet batch files. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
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

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- ClickHouse Insert Rule: Target >= 10,000 rows per batch or enable async_insert = 1; never stream 1-row synchronous INSERTs.
- Sort Key Rule: Put low-cardinality equality filter columns before timestamp/high-cardinality columns in MergeTree ORDER BY.
- Parquet Rule: Avoid thousands of tiny < 1 MB Parquet files; compact into ~128-512 MB files for optimal DuckDB/S3 scan throughput.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Partitioning a ClickHouse table by user_id or day across 10 years, creating tens of thousands of parts and crashing merges.
- [!] Running thousands of 1-row INSERTs per second into ClickHouse without async_insert, triggering 'Too many parts' rejections.
- [!] Using ReplacingMergeTree and forgetting FINAL or argMax aggregation when querying, returning un-deduplicated rows.

### Verification Checklist
- [ ] Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout.
- [ ] Batched ingestion or CDC/Kafka pipeline specification.
- [ ] Incremental Materialized View for high-frequency dashboard rollups.
- [ ] Query plan verification showing granule/row-group pruning.
