[CmdletBinding()]
param(
    [Parameter(Mandatory)]
    [ValidateSet('Azure', 'Local')]
    [string] $Environment,

    [string] $DatabaseName
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'database-common.ps1')

function Invoke-VerificationTableQuery {
    param(
        [Parameter(Mandatory)] [System.Data.SqlClient.SqlConnection] $Connection,
        [Parameter(Mandatory)] [string] $Query
    )

    $command = $Connection.CreateCommand()
    $command.CommandText = $Query
    $reader = $command.ExecuteReader()
    try {
        $table = [System.Data.DataTable]::new()
        $table.Load($reader)
        return ,$table
    }
    finally {
        $reader.Dispose()
        $command.Dispose()
    }
}

function Invoke-VerificationScalarQuery {
    param(
        [Parameter(Mandatory)] [System.Data.SqlClient.SqlConnection] $Connection,
        [Parameter(Mandatory)] [string] $Query
    )

    $command = $Connection.CreateCommand()
    $command.CommandText = $Query
    try { return $command.ExecuteScalar() }
    finally { $command.Dispose() }
}

$connectionString = Get-DatabaseEnvironmentConnectionString -Environment $Environment
if (-not [string]::IsNullOrWhiteSpace($DatabaseName)) {
    if ($DatabaseName -notmatch '^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$') {
        throw 'Database name must be 1–128 characters and use only letters, digits, underscores, periods, or hyphens.'
    }
    $connectionString = New-ConnectionStringForDatabase -ConnectionString $connectionString -DatabaseName $DatabaseName
}
$connectionInfo = Get-DatabaseConnectionInfo -ConnectionString $connectionString
if ([string]::IsNullOrWhiteSpace($connectionInfo.DatabaseName)) {
    throw 'The connection string must specify a database, or pass -DatabaseName explicitly.'
}

$expectedMigrationsPath = Join-Path $PSScriptRoot '..\..\CatCare.Infrastructure\Data\Migrations'
$expectedMigrationsPath = [IO.Path]::GetFullPath($expectedMigrationsPath)
if (-not (Test-Path -LiteralPath $expectedMigrationsPath -PathType Container)) {
    throw 'Could not locate CatCare.Infrastructure/Data/Migrations relative to this script. Run it from a repository checkout.'
}
$expectedMigrations = @(
    Get-ChildItem -LiteralPath $expectedMigrationsPath -Filter '*.cs' |
        Where-Object { $_.Name -notmatch '\.Designer\.cs$|ModelSnapshot\.cs$' } |
        ForEach-Object { $_.BaseName } |
        Sort-Object
)

$connection = $null
$failures = [System.Collections.Generic.List[string]]::new()
try {
    $connection = [System.Data.SqlClient.SqlConnection]::new($connectionString)
    $connection.Open()
    $currentDatabase = [string](Invoke-VerificationScalarQuery -Connection $connection -Query 'SELECT DB_NAME();')
    Write-Host "Connectivity: OK ($currentDatabase)"

    $tableRows = Invoke-VerificationTableQuery -Connection $connection -Query @'
SELECT CONCAT(s.name, '.', t.name) AS TableName
FROM sys.tables AS t
INNER JOIN sys.schemas AS s ON s.schema_id = t.schema_id
ORDER BY s.name, t.name;
'@
    $availableTables = @($tableRows.Rows | ForEach-Object { [string]$_.TableName })

    $requiredTables = @(
        'dbo.__EFMigrationsHistory',
        'dbo.AspNetUsers', 'dbo.AspNetRoles', 'dbo.AspNetUserRoles',
        'dbo.AspNetRoleClaims', 'dbo.AspNetUserClaims', 'dbo.AspNetUserLogins', 'dbo.AspNetUserTokens',
        'dbo.Articles', 'dbo.ArticleCategories', 'dbo.ArticleRevisions', 'dbo.ArticleReviews', 'dbo.ArticleReferences'
    )
    $missingTables = @($requiredTables | Where-Object { $_ -notin $availableTables })
    if ($missingTables.Count -eq 0) {
        Write-Host "Required tables: OK ($($requiredTables.Count) checked)"
    }
    else {
        Write-Host "Missing required tables: $($missingTables -join ', ')"
        $failures.Add('One or more expected application or Identity tables are missing.')
    }

    $appliedMigrations = @()
    if ('dbo.__EFMigrationsHistory' -in $availableTables) {
        $migrationRows = Invoke-VerificationTableQuery -Connection $connection -Query 'SELECT MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId;'
        $appliedMigrations = @($migrationRows.Rows | ForEach-Object { [string]$_.MigrationId })
        $missingMigrations = @($expectedMigrations | Where-Object { $_ -notin $appliedMigrations })
        Write-Host "Applied migrations: $($appliedMigrations.Count); repository migrations: $($expectedMigrations.Count)"
        if ($appliedMigrations.Count -gt 0) { Write-Host "Applied migration IDs: $($appliedMigrations -join ', ')" }
        if ($missingMigrations.Count -gt 0) {
            Write-Host "Missing migrations: $($missingMigrations -join ', ')"
            $failures.Add('The database is missing migrations present in this repository.')
        }
        else {
            Write-Host 'Migration history: OK (all repository migrations are applied)'
        }
    }
    else {
        $failures.Add('__EFMigrationsHistory is missing.')
    }

    $foreignKeys = Invoke-VerificationTableQuery -Connection $connection -Query @'
SELECT fk.name AS ConstraintName,
       CONCAT(QUOTENAME(parentSchema.name), '.', QUOTENAME(parentTable.name)) AS ParentTable,
       CONCAT(QUOTENAME(referencedSchema.name), '.', QUOTENAME(referencedTable.name)) AS ReferencedTable,
       fk.is_disabled AS IsDisabled,
       fk.is_not_trusted AS IsNotTrusted
FROM sys.foreign_keys AS fk
INNER JOIN sys.tables AS parentTable ON parentTable.object_id = fk.parent_object_id
INNER JOIN sys.schemas AS parentSchema ON parentSchema.schema_id = parentTable.schema_id
INNER JOIN sys.tables AS referencedTable ON referencedTable.object_id = fk.referenced_object_id
INNER JOIN sys.schemas AS referencedSchema ON referencedSchema.schema_id = referencedTable.schema_id
ORDER BY fk.name;
'@
    $expectedForeignKeys = @(
        'FK_AspNetRoleClaims_AspNetRoles_RoleId',
        'FK_AspNetUserClaims_AspNetUsers_UserId',
        'FK_AspNetUserLogins_AspNetUsers_UserId',
        'FK_AspNetUserRoles_AspNetRoles_RoleId',
        'FK_AspNetUserRoles_AspNetUsers_UserId',
        'FK_AspNetUserTokens_AspNetUsers_UserId',
        'FK_ArticleReviews_AspNetUsers_ReviewerId',
        'FK_Articles_ArticleCategories_CategoryId',
        'FK_Articles_ArticleRevisions_PublishedRevisionId',
        'FK_Articles_AspNetUsers_AuthorId',
        'FK_ArticleReferences_ArticleRevisions_RevisionId',
        'FK_ArticleReviews_ArticleRevisions_RevisionId',
        'FK_ArticleRevisions_Articles_ArticleId'
    )
    $actualForeignKeys = @($foreignKeys.Rows | ForEach-Object { [string]$_.ConstraintName })
    $missingForeignKeys = @($expectedForeignKeys | Where-Object { $_ -notin $actualForeignKeys })
    $invalidForeignKeys = @($foreignKeys.Rows | Where-Object { [bool]$_.IsDisabled -or [bool]$_.IsNotTrusted })
    Write-Host "Foreign keys: $($actualForeignKeys.Count) found; $($missingForeignKeys.Count) expected constraints missing; $($invalidForeignKeys.Count) disabled or untrusted"
    foreach ($foreignKey in $foreignKeys.Rows) {
        Write-Host ("  {0}: {1} -> {2}" -f $foreignKey.ConstraintName, $foreignKey.ParentTable, $foreignKey.ReferencedTable)
    }
    if ($missingForeignKeys.Count -gt 0) {
        Write-Host "Missing foreign keys: $($missingForeignKeys -join ', ')"
        $failures.Add('One or more expected foreign-key constraints are missing.')
    }
    if ($invalidForeignKeys.Count -gt 0) {
        $failures.Add('One or more foreign-key constraints are disabled or untrusted.')
    }

    $rowCountTables = @(
        'AspNetUsers', 'AspNetRoles', 'AspNetUserRoles', 'AspNetRoleClaims',
        'AspNetUserClaims', 'AspNetUserLogins', 'AspNetUserTokens',
        'Articles', 'ArticleCategories', 'ArticleRevisions', 'ArticleReviews', 'ArticleReferences'
    )
    Write-Host 'Table row counts (counts only; no user or article content is read):'
    foreach ($tableName in $rowCountTables) {
        if ("dbo.$tableName" -in $availableTables) {
            $count = Invoke-VerificationScalarQuery -Connection $connection -Query "SELECT COUNT_BIG(*) FROM [dbo].[$tableName];"
            Write-Host ("  {0}: {1}" -f $tableName, $count)
        }
    }
}
catch {
    $failures.Add('A verification query failed. Check read permissions and the database schema; query details were not displayed.')
    Write-Host 'Database connection or verification query failed.'
}
finally {
    if ($null -ne $connection) { $connection.Dispose() }
}

if ($failures.Count -gt 0) {
    foreach ($failure in $failures) { Write-Error $failure -ErrorAction Continue }
    throw 'Database verification failed. Do not switch the application to this database yet.'
}

Write-Host 'Database verification passed.'

