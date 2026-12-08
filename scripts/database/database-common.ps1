Set-StrictMode -Version Latest

function Get-DatabaseEnvironmentConnectionString {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [ValidateSet('Azure', 'Local')]
        [string] $Environment
    )

    $variableName = if ($Environment -eq 'Azure') {
        'MEWPAPER_AZURE_SQL_CONNECTION'
    }
    else {
        'MEWPAPER_LOCAL_SQL_CONNECTION'
    }

    $connectionString = [Environment]::GetEnvironmentVariable($variableName, 'Process')
    if ([string]::IsNullOrWhiteSpace($connectionString)) {
        throw "Environment variable $variableName is not set. Set it in this PowerShell session and retry."
    }

    try {
        $builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($connectionString)
        if ([string]::IsNullOrWhiteSpace($builder.DataSource)) {
            throw 'invalid connection string shape'
        }
    }
    catch {
        throw "Environment variable $variableName does not contain a usable SQL Server connection string. Its value was not displayed."
    }

    return $connectionString
}

function Get-DatabaseConnectionInfo {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)]
        [string] $ConnectionString
    )

    try {
        $builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($ConnectionString)
        if ([string]::IsNullOrWhiteSpace($builder.DataSource)) {
            throw 'invalid connection string shape'
        }

        return [pscustomobject]@{
            Builder = $builder
            Server = [string]$builder.DataSource
            DatabaseName = [string]$builder.InitialCatalog
        }
    }
    catch {
        throw 'The SQL Server connection string could not be parsed. Its value was not displayed.'
    }
}

function New-ConnectionStringForDatabase {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)] [string] $ConnectionString,
        [Parameter(Mandatory)] [ValidateLength(1, 128)] [string] $DatabaseName
    )

    $info = Get-DatabaseConnectionInfo -ConnectionString $ConnectionString
    $info.Builder['Initial Catalog'] = $DatabaseName
    return $info.Builder.ConnectionString
}

function Test-DatabaseExists {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)] [string] $ConnectionString,
        [Parameter(Mandatory)] [ValidateLength(1, 128)] [string] $DatabaseName
    )

    $masterConnectionString = New-ConnectionStringForDatabase -ConnectionString $ConnectionString -DatabaseName 'master'
    $connection = $null
    $command = $null
    try {
        $connection = [System.Data.SqlClient.SqlConnection]::new($masterConnectionString)
        $connection.Open()
        $command = $connection.CreateCommand()
        $command.CommandText = 'SELECT CASE WHEN DB_ID(@databaseName) IS NULL THEN 0 ELSE 1 END;'
        $parameter = $command.Parameters.Add('@databaseName', [System.Data.SqlDbType]::NVarChar, 128)
        $parameter.Value = $DatabaseName
        return [Convert]::ToBoolean($command.ExecuteScalar())
    }
    catch {
        throw 'Could not confirm whether the target database exists. No import was started. Check connectivity, database-list permissions, and SQL authentication support.'
    }
    finally {
        if ($null -ne $command) { $command.Dispose() }
        if ($null -ne $connection) { $connection.Dispose() }
    }
}

function Assert-DatabaseDoesNotExist {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)] [bool] $Exists,
        [Parameter(Mandatory)] [string] $DatabaseName
    )

    if ($Exists) {
        throw "Target database '$DatabaseName' already exists. Import refused; no database was changed. Choose a new database name."
    }
}

function Assert-BacpacFile {
    [CmdletBinding()]
    param([Parameter(Mandatory)] [string] $Path)

    if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        throw "BACPAC file does not exist: $Path"
    }

    $file = Get-Item -LiteralPath $Path
    if ($file.Length -eq 0 -or $file.Extension -ine '.bacpac') {
        throw 'The selected file must be a non-empty .bacpac file.'
    }

    $archive = $null
    try {
        $archive = [System.IO.Compression.ZipFile]::OpenRead($file.FullName)
        $hasModel = @($archive.Entries | Where-Object { $_.FullName -ieq 'model.xml' }).Count -gt 0
        if (-not $hasModel) { throw 'model missing' }
    }
    catch {
        throw 'The selected file is not a readable BACPAC archive with a model.xml entry.'
    }
    finally {
        if ($null -ne $archive) { $archive.Dispose() }
    }

    return $file.FullName
}

function Get-SqlPackageExecutable {
    [CmdletBinding()]
    param()

    $command = Get-Command sqlpackage, sqlpackage.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($null -eq $command) {
        throw 'SqlPackage is required but was not found on PATH. Install it with: dotnet tool install -g Microsoft.SqlPackage. Then open a new PowerShell window.'
    }

    return $command.Source
}

function Invoke-SqlPackageQuietly {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory)] [string] $Executable,
        [Parameter(Mandatory)] [string[]] $Arguments
    )

    try {
        $null = & $Executable @Arguments 2>&1
        $exitCode = $LASTEXITCODE
    }
    catch {
        throw 'SqlPackage could not be started. Diagnostic output was suppressed to avoid exposing connection details.'
    }

    if ($exitCode -ne 0) {
        throw "SqlPackage failed with exit code $exitCode. Its output was suppressed to avoid exposing connection details; check the target server and BACPAC, then retry."
    }
}

