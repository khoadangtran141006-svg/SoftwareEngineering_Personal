param(
  [string]$Database = $env:DB_NAME,
  [string]$User = $env:DB_USERNAME,
  [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\backups')
)

if (-not $Database) { $Database = 'brewlite_db' }
if (-not $User) { $User = 'postgres' }

$ErrorActionPreference = 'Stop'
$containerId = docker compose ps -q postgres
if (-not $containerId) { throw 'PostgreSQL Compose service is not running.' }

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupName = "brewlite-$stamp.dump"
$containerPath = "/tmp/$backupName"
$targetPath = Join-Path (Resolve-Path $OutputDirectory) $backupName

docker compose exec -T postgres pg_dump "--username=$User" "--dbname=$Database" --format=custom "--file=$containerPath"
if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed.' }

docker cp "${containerId}:$containerPath" $targetPath
if ($LASTEXITCODE -ne 0) { throw 'Could not copy backup out of the PostgreSQL container.' }

docker compose exec -T postgres rm -f $containerPath
Write-Output "Backup created: $targetPath"
