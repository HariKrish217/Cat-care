# MewsPaper database handover

These scripts create and verify BACPAC copies of the existing CatCare SQL Server database. They do not change the API connection string, apply EF migrations, delete a database, or provision Azure resources.

## Repository findings

- The active API is `Cat.Care.Api`; its `ApplicationDbContext` is in `CatCare.Infrastructure` and uses EF Core's SQL Server provider.
- `Cat.Care.Api/appsettings.json` currently points to LocalDB database `CatCareDb`. No repository-defined database environment variable convention was found. ASP.NET Core configuration supports `ConnectionStrings__DefaultConnection` as a process environment override; the scripts below do not set it.
- EF migrations are under `CatCare.Infrastructure/Data/Migrations`. The current model contains the standard Identity tables and the article, category, revision, review and reference tables.
- The inspected schema uses SQL Server identity columns, regular indexes/foreign keys, `nvarchar` columns (including `nvarchar(max)` for content), and `datetime2`. The contributor migration uses `UPDATE`, `TOP (1)`, `LTRIM`/`RTRIM`, and ordinary joins. No temporal tables, FILESTREAM, full-text indexes, CLR types, memory-optimized tables, or other Azure SQL blockers were found in the inspected model/migrations. This is a source review, not a test against an Azure database; SqlPackage may still report compatibility issues for a particular database or principal.
- `Program.cs` calls `Database.MigrateAsync()` at API startup. Do not point the API at a database with pending migrations unless you intend that startup to apply them. The handover scripts never start the API.

## Prerequisites

Install SqlPackage using Microsoft's .NET tool:

```powershell
dotnet tool install -g Microsoft.SqlPackage
```

Open a new PowerShell window after installation if `sqlpackage` is not on `PATH`. Microsoft's installation and CLI references are linked here: [Install SqlPackage](https://learn.microsoft.com/en-us/sql/tools/sqlpackage/sqlpackage-download) and [SqlPackage CLI](https://learn.microsoft.com/en-us/sql/tools/sqlpackage/sqlpackage).

The import/verification scripts use the Windows PowerShell/.NET SQL client (`System.Data.SqlClient`) to check target database existence and inspect tables. They require permission to connect to `master` and view database metadata. The supplied connection string must use an authentication mode supported by that client (for example SQL authentication or Windows integrated authentication). If your Azure setup uses Microsoft Entra-only authentication, these scripts will fail closed before import; do not bypass the existence check.

## Set connection strings in this PowerShell session

Use environment variables only for this session. Masked input avoids echoing the value into the terminal. Do not paste a connection string into a checked-in file, command-line example, issue, or chat. Include encryption for Azure SQL.

```powershell
$env:MEWPAPER_AZURE_SQL_CONNECTION = Read-Host -MaskInput 'Azure SQL connection string'
$env:MEWPAPER_LOCAL_SQL_CONNECTION = Read-Host -MaskInput 'Local SQL Server connection string'
```

The Azure value should identify the intended server and an existing database on that server; it must have the permissions SqlPackage needs to export/import and the SQL client needs to inspect `master`. The local value may target LocalDB or SQL Server Express. The import script replaces only the database/catalog in memory when it connects to `master` and when it creates the new staging database. It does not print the connection string.

When finished, clear the session values:

```powershell
Remove-Item Env:MEWPAPER_AZURE_SQL_CONNECTION -ErrorAction SilentlyContinue
Remove-Item Env:MEWPAPER_LOCAL_SQL_CONNECTION -ErrorAction SilentlyContinue
```

The connection string is passed to SqlPackage as a process argument because that is how the CLI accepts it. The scripts suppress SqlPackage output and never echo the argument, but a sufficiently privileged local process inspector may be able to see process arguments while an operation is running. Avoid running these scripts on a shared/untrusted Windows account.

## Export a database

Exports default to `%USERPROFILE%\Documents\MewsPaperBackups`, outside the repository. You can specify another directory. Existing files are never overwritten or deleted; a numeric suffix is added if a timestamped name already exists.

```powershell
pwsh -NoProfile -File .\scripts\database\export-database.ps1 -Source Azure
pwsh -NoProfile -File .\scripts\database\export-database.ps1 -Source Local -OutputDirectory 'D:\MewsPaperBackups'
```

The output filename uses the form `mewspaper-azure-YYYYMMDD-HHMMSS.bacpac` or `mewspaper-local-YYYYMMDD-HHMMSS.bacpac`. On failure, captured SqlPackage output is suppressed to prevent accidental credential disclosure; the error includes the exit code. Confirm the file exists and is non-empty before continuing. Stop application writes before export for a consistent handover.

## Azure → Local

1. Stop writes to the Azure database (including any running API instances).
2. Export Azure:

   ```powershell
   .\scripts\database\export-database.ps1 -Source Azure
   ```

3. Import the resulting file to a new LocalDB/Express database. By default, the script generates a unique `MewsPaper_Staging_...` database name. To choose another new name, pass `-TargetDatabaseName`.

   ```powershell
   .\scripts\database\import-database.ps1 -Target Local -BacpacPath 'C:\path\to\mewspaper-azure-YYYYMMDD-HHMMSS.bacpac'
   # Optional explicit new name:
   .\scripts\database\import-database.ps1 -Target Local -BacpacPath 'C:\path\to\backup.bacpac' -TargetDatabaseName 'MewsPaper_Staging_20261208'
   ```

4. The import checks that the BACPAC is a readable archive, connects to `master`, checks the target name, refuses if it already exists, then requires you to type `IMPORT`. It never drops an existing database. If SqlPackage fails partway through, any partial staging database is left in place for you to inspect; no cleanup runs automatically.
5. Verify the staging database:

   ```powershell
   .\scripts\database\verify-database.ps1 -Environment Local -DatabaseName 'MewsPaper_Staging_...'
   ```

6. Compare the source and target verification summaries while writes remain stopped. The verifier prints table row counts, schema-table presence, migration IDs/counts, and foreign-key health only; it does not read personal user or article content. The source and target counts should match when using a quiescent copy. Investigate any difference before switching.
7. Only after verification, manually set the local API process connection variable and restart it:

   ```powershell
   $env:ConnectionStrings__DefaultConnection = Read-Host -MaskInput 'Verified local staging SQL connection string'
   ```

   This variable is a manual override, not a script side effect. Check that its database is the verified staging database. Remember that API startup automatically applies pending EF migrations; compare `__EFMigrationsHistory` first.
8. Keep the previous LocalDB database and Azure database intact until the local API and editorial workflow have been tested. Rollback means stopping writes, restoring the previous connection variable, and restarting the API. Do not delete either database as part of routine rollback.

## Local → Azure

1. Stop local writes and stop any API process connected to the local database.
2. Export the local database:

   ```powershell
   .\scripts\database\export-database.ps1 -Source Local
   ```

3. Import into a new Azure staging database. The target SQL principal must have the permissions required to create a database. The script refuses an existing database name and asks for the exact `IMPORT` confirmation.

   ```powershell
   .\scripts\database\import-database.ps1 -Target Azure -BacpacPath 'C:\path\to\mewspaper-local-YYYYMMDD-HHMMSS.bacpac'
   ```

4. Verify the Azure staging database and compare its table counts/migration history with the stopped local source:

   ```powershell
   .\scripts\database\verify-database.ps1 -Environment Azure -DatabaseName 'MewsPaper_Staging_...'
   .\scripts\database\verify-database.ps1 -Environment Local
   ```

5. Separately confirm the API hosting environment can connect to the staging database and has the correct permissions. BACPAC import does not configure application hosting secrets, server-level logins, firewall rules, or Cloudflare/API networking.
6. Change the API's production `ConnectionStrings__DefaultConnection` secret manually to the verified Azure staging database, then restart/redeploy the API through its normal hosting process. Do not put credentials into `appsettings.json` or the frontend.
7. Test sign-in, article reads, author/admin operations, and publishing against the new target while writes remain controlled. If verification fails, point the API back to the previous connection string and restart it. Keep the previous database unchanged and available until the new connection has been confirmed in use.

Changing a connection string alone does not complete a safe cutover: stop writes, verify the restored data, switch the API process configuration, restart it, test it, and retain the former database for rollback. After successful cutover, resume writes in one environment only to avoid diverging copies.

## Verify command details

```powershell
.\scripts\database\verify-database.ps1 -Environment Local
.\scripts\database\verify-database.ps1 -Environment Azure -DatabaseName 'MewsPaper_Staging_...'
```

Verification fails with a non-zero script result if a required Identity/article table is missing, a repository migration is not present in `__EFMigrationsHistory`, no foreign keys exist, any are disabled/untrusted, or the required inspection query cannot complete.

## Script checks (no database access)

Run the local test harness:

```powershell
pwsh -NoProfile -File .\scripts\database\test-database-scripts.ps1
```

These checks cover syntax, required-argument/environment validation, missing and malformed BACPAC handling, the refusal guard for an existing target, and suppression of a fake SqlPackage's output. They do not connect to LocalDB or Azure SQL and do not simulate a full successful import/export.
