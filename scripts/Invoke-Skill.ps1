<#
.SYNOPSIS
PowerShell runner for standalone skill repository sql-clickhouse-duckdb-olap.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/sql-clickhouse-duckdb-olap'
)

$ErrorActionPreference = 'Stop'
$SkillId = '071'
$SkillSlug = 'sql-clickhouse-duckdb-olap'
$RepoUrl = 'https://github.com/vbc-official/sql-clickhouse-duckdb-olap.git'

$RequiredInputs = @(
    @{ Field = 'Engine Choice'; Detail = 'DuckDB (embedded/in-process/Parquet) vs ClickHouse (distributed/server OLAP).' },
    @{ Field = 'Event Schema & Volume'; Detail = 'Columns, daily row volume, and retention window.' },
    @{ Field = 'Core Analytical Queries'; Detail = 'Top dashboards, filters, group-bys, and funnel/window queries.' },
    @{ Field = 'Ingestion Source'; Detail = 'Kafka, CDC from Postgres, or S3 Parquet batch files.' }
)
$Checklist = @(
    'Columnar DDL (ClickHouse MergeTree with LowCardinality, ORDER BY, PARTITION BY, TTL) or DuckDB Parquet layout.',
    'Batched ingestion or CDC/Kafka pipeline specification.',
    'Incremental Materialized View for high-frequency dashboard rollups.',
    'Query plan verification showing granule/row-group pruning.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Fast Analytical Workloads with DuckDB and ClickHouse Schemas'
            Category = 'Database & SQL Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
