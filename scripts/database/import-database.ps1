[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Azure', 'Local')]
    [string] $Target,

    [Parameter(Mandatory)]
    [string] $BacpacPath,

    [string] $TargetDatabaseName
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'database-common.ps1')

$sourceFile = Assert-BacpacFile -Path $BacpacPath
$connectionString = Get-DatabaseEnvironmentConnectionString -Environment $Target
$sqlPackage = Get-SqlPackageExecutable
$connectionInfo = Get-DatabaseConnectionInfo -ConnectionString $connectionString

if ([string]::IsNullOrWhiteSpace($TargetDatabaseName)) {
    $timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
    $uniqueSuffix = [Guid]::NewGuid().ToString('N').Substring(0, 6)
    $TargetDatabaseName = "MewsPaper_Staging_${timestamp}_${uniqueSuffix}"
}
if ($TargetDatabaseName -notmatch '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$') {
    throw 'Target database name must be 1–128 characters and use only letters, digits, underscores, periods, or hyphens; it must start with a letter, digit, or underscore.'
}

Write-Host "Target server: $($connectionInfo.Server)"
Write-Host "New database: $TargetDatabaseName"
Write-Host "BACPAC: $sourceFile"

$exists = Test-DatabaseExists -ConnectionString $connectionString -DatabaseName $TargetDatabaseName
Assert-DatabaseDoesNotExist -Exists $exists -DatabaseName $TargetDatabaseName

$confirmation = Read-Host "Type IMPORT to create this new database from the BACPAC"
if ($confirmation -cne 'IMPORT') {
    Write-Host 'Import cancelled. No database was changed.'
    return
}

$targetConnectionString = New-ConnectionStringForDatabase -ConnectionString $connectionString -DatabaseName $TargetDatabaseName
$arguments = @(
    '/Action:Import',
    "/SourceFile:$sourceFile",
    "/TargetConnectionString:$targetConnectionString"
)
Invoke-SqlPackageQuietly -Executable $sqlPackage -Arguments $arguments

try {
    $created = Test-DatabaseExists -ConnectionString $connectionString -DatabaseName $TargetDatabaseName
}
catch {
    throw "SqlPackage returned success, but the new database could not be confirmed afterward. The database was not deleted; verify '$TargetDatabaseName' manually."
}
if (-not $created) {
    throw "SqlPackage returned success, but '$TargetDatabaseName' was not found afterward. No cleanup was attempted."
}

Write-Host 'BACPAC import completed successfully.'
Write-Host "New database retained at: $($connectionInfo.Server) / $TargetDatabaseName"
Write-Host 'Run verify-database.ps1 before changing the application connection string.'

