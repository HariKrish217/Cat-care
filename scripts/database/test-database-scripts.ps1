$ErrorActionPreference = 'Stop'
$scriptDirectory = $PSScriptRoot
. (Join-Path $scriptDirectory 'database-common.ps1')

$scriptFiles = @(
    'database-common.ps1',
    'export-database.ps1',
    'import-database.ps1',
    'verify-database.ps1',
    'test-database-scripts.ps1'
) | ForEach-Object { Join-Path $scriptDirectory $_ }

$passed = 0
$failed = [System.Collections.Generic.List[string]]::new()

function Invoke-Check {
    param([string] $Name, [scriptblock] $Action)
    try {
        & $Action
        $script:passed++
        Write-Host "PASS: $Name"
    }
    catch {
        $script:failed.Add("$Name — $($_.Exception.Message)")
        Write-Host "FAIL: $Name"
    }
}

Invoke-Check 'All PowerShell files parse without syntax errors' {
    foreach ($file in $scriptFiles) {
        $tokens = $null
        $parseErrors = $null
        [System.Management.Automation.Language.Parser]::ParseFile($file, [ref]$tokens, [ref]$parseErrors) | Out-Null
        if ($parseErrors.Count -gt 0) { throw "Syntax error in $(Split-Path $file -Leaf)." }
    }
}

Invoke-Check 'Missing environment variable is rejected without exposing its value' {
    $savedValue = $env:MEWPAPER_LOCAL_SQL_CONNECTION
    try {
        Remove-Item Env:MEWPAPER_LOCAL_SQL_CONNECTION -ErrorAction SilentlyContinue
        try {
            Get-DatabaseEnvironmentConnectionString -Environment Local | Out-Null
            throw 'Expected missing environment variable error.'
        }
        catch {
            if ($_.Exception.Message -notmatch 'MEWPAPER_LOCAL_SQL_CONNECTION') { throw 'Unexpected error for missing environment variable.' }
            if ($_.Exception.Message -match 'TOP_SECRET_SENTINEL') { throw 'Error text exposed a sentinel secret.' }
        }
    }
    finally {
        if ($null -ne $savedValue) { $env:MEWPAPER_LOCAL_SQL_CONNECTION = $savedValue }
        else { Remove-Item Env:MEWPAPER_LOCAL_SQL_CONNECTION -ErrorAction SilentlyContinue }
    }
}

if ($null -eq (Get-Command sqlpackage, sqlpackage.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1)) {
    Invoke-Check 'Missing SqlPackage reports the official installation command' {
        try {
            Get-SqlPackageExecutable | Out-Null
            throw 'Expected missing SqlPackage error.'
        }
        catch {
            if ($_.Exception.Message -notmatch 'dotnet tool install -g Microsoft\.SqlPackage') {
                throw 'The missing SqlPackage message did not provide an installation command.'
            }
        }
    }
}

Invoke-Check 'Connection string database can be changed without printing the secret' {
    $connectionString = 'Server=example.invalid;Initial Catalog=OriginalDb;User ID=sample-user;Password=TOP_SECRET_SENTINEL_9081;Encrypt=True;'
    $changed = New-ConnectionStringForDatabase -ConnectionString $connectionString -DatabaseName 'MewsPaper_Staging_Test'
    $builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($changed)
    if ($builder.InitialCatalog -ne 'MewsPaper_Staging_Test') { throw 'Database override failed.' }
    if ($changed -notmatch 'TOP_SECRET_SENTINEL_9081') { throw 'Connection string auth settings were not preserved in memory.' }
}

Invoke-Check 'Missing and malformed BACPAC files are rejected' {
    $missingPath = Join-Path ([IO.Path]::GetTempPath()) ('mewspaper-missing-' + [Guid]::NewGuid().ToString('N') + '.bacpac')
    try { Assert-BacpacFile -Path $missingPath | Out-Null; throw 'Expected missing-file error.' }
    catch { if ($_.Exception.Message -notmatch 'does not exist') { throw 'Missing BACPAC was not rejected.' } }

    $badPath = Join-Path ([IO.Path]::GetTempPath()) ('mewspaper-invalid-' + [Guid]::NewGuid().ToString('N') + '.bacpac')
    try {
        [IO.File]::WriteAllText($badPath, 'not a bacpac')
        try { Assert-BacpacFile -Path $badPath | Out-Null; throw 'Expected invalid-archive error.' }
        catch { if ($_.Exception.Message -notmatch 'readable BACPAC') { throw 'Malformed BACPAC was not rejected.' } }
    }
    finally { Remove-Item -LiteralPath $badPath -Force -ErrorAction SilentlyContinue }
}

Invoke-Check 'Import rejects a missing BACPAC before reading credentials or connecting' {
    $savedValue = $env:MEWPAPER_LOCAL_SQL_CONNECTION
    try {
        Remove-Item Env:MEWPAPER_LOCAL_SQL_CONNECTION -ErrorAction SilentlyContinue
        $missingPath = Join-Path ([IO.Path]::GetTempPath()) ('mewspaper-import-missing-' + [Guid]::NewGuid().ToString('N') + '.bacpac')
        try {
            & (Join-Path $scriptDirectory 'import-database.ps1') -Target Local -BacpacPath $missingPath | Out-Null
            throw 'Import accepted a missing BACPAC.'
        }
        catch {
            if ($_.Exception.Message -notmatch 'does not exist') { throw 'Import did not fail on the missing BACPAC before credential lookup.' }
        }
    }
    finally {
        if ($null -ne $savedValue) { $env:MEWPAPER_LOCAL_SQL_CONNECTION = $savedValue }
        else { Remove-Item Env:MEWPAPER_LOCAL_SQL_CONNECTION -ErrorAction SilentlyContinue }
    }
}

Invoke-Check 'Existing database guard refuses import' {
    try {
        Assert-DatabaseDoesNotExist -Exists $true -DatabaseName 'MewsPaper_Existing'
        throw 'Expected existing database guard to reject the target.'
    }
    catch {
        if ($_.Exception.Message -notmatch 'already exists') { throw 'Existing database guard did not provide the expected refusal.' }
    }
}

Invoke-Check 'SqlPackage output is suppressed even if it contains a credential sentinel' {
    $fakePath = Join-Path ([IO.Path]::GetTempPath()) ('fake-sqlpackage-' + [Guid]::NewGuid().ToString('N') + '.cmd')
    $secretSentinel = 'TOP_SECRET_SENTINEL_9081'
    try {
        Set-Content -LiteralPath $fakePath -Value '@echo off', 'echo %*', 'exit /b 0' -Encoding Ascii
        $result = Invoke-SqlPackageQuietly -Executable $fakePath -Arguments @("/ConnectionString:$secretSentinel")
        if ($null -ne $result -and ([string]$result).Contains($secretSentinel)) { throw 'SqlPackage output was returned to the caller.' }
    }
    finally { Remove-Item -LiteralPath $fakePath -Force -ErrorAction SilentlyContinue }
}

Invoke-Check 'SqlPackage failure diagnostics do not include connection arguments' {
    $fakePath = Join-Path ([IO.Path]::GetTempPath()) ('fake-sqlpackage-failure-' + [Guid]::NewGuid().ToString('N') + '.cmd')
    $secretSentinel = 'TOP_SECRET_SENTINEL_9081'
    try {
        Set-Content -LiteralPath $fakePath -Value '@echo off', 'echo %*', 'exit /b 23' -Encoding Ascii
        try {
            Invoke-SqlPackageQuietly -Executable $fakePath -Arguments @("/ConnectionString:$secretSentinel") | Out-Null
            throw 'Expected SqlPackage failure.'
        }
        catch {
            if ($_.Exception.Message -notmatch 'exit code 23') { throw 'SqlPackage error code was not reported.' }
            if ($_.Exception.Message.Contains($secretSentinel)) { throw 'SqlPackage error included a connection argument.' }
        }
    }
    finally { Remove-Item -LiteralPath $fakePath -Force -ErrorAction SilentlyContinue }
}

Invoke-Check 'Invalid environment argument is rejected by script validation' {
    $output = @()
    try { $output = & (Join-Path $scriptDirectory 'export-database.ps1') -Source Public 2>&1 }
    catch { $output = @($_) }
    if (-not (($output | Out-String) -match 'ValidateSet|valid value|argument')) {
        throw 'An unsupported source environment was not rejected.'
    }
}

Write-Host "`nChecks passed: $passed; failed: $($failed.Count)"
if ($failed.Count -gt 0) {
    foreach ($failure in $failed) { Write-Error $failure -ErrorAction Continue }
    throw 'Database handover script checks failed.'
}

