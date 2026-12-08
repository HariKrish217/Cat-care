[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Azure', 'Local')]
    [string] $Source,

    [string] $OutputDirectory
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'database-common.ps1')

$connectionString = Get-DatabaseEnvironmentConnectionString -Environment $Source
$sourceInfo = Get-DatabaseConnectionInfo -ConnectionString $connectionString
if ([string]::IsNullOrWhiteSpace($sourceInfo.DatabaseName)) {
    throw "The $Source connection string must specify the exact source database name."
}
$sqlPackage = Get-SqlPackageExecutable

if ([string]::IsNullOrWhiteSpace($OutputDirectory)) {
    $documents = [Environment]::GetFolderPath([Environment+SpecialFolder]::MyDocuments)
    if ([string]::IsNullOrWhiteSpace($documents)) { $documents = $HOME }
    $OutputDirectory = Join-Path $documents 'MewsPaperBackups'
}

$outputPath = [IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $outputPath -Force | Out-Null

$environmentLabel = $Source.ToLowerInvariant()
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$targetFile = Join-Path $outputPath "mewspaper-$environmentLabel-$timestamp.bacpac"
$suffix = 1
while (Test-Path -LiteralPath $targetFile) {
    $targetFile = Join-Path $outputPath ("mewspaper-{0}-{1}-{2:D2}.bacpac" -f $environmentLabel, $timestamp, $suffix)
    $suffix++
}

$arguments = @(
    '/Action:Export',
    "/SourceConnectionString:$connectionString",
    "/TargetFile:$targetFile"
)
Invoke-SqlPackageQuietly -Executable $sqlPackage -Arguments $arguments

if (-not (Test-Path -LiteralPath $targetFile -PathType Leaf)) {
    throw 'SqlPackage returned success but the expected BACPAC file was not created.'
}
if ((Get-Item -LiteralPath $targetFile).Length -eq 0) {
    throw 'SqlPackage returned success but the BACPAC file is empty. The file was retained for inspection.'
}

Write-Host 'Database export completed successfully.'
Write-Host "BACPAC: $targetFile"

