# CatCare

CatCare is a modular publishing platform for community-written cat-care articles. The solution targets .NET 9 and contains `CatCare.Core` (domain), `CatCare.Infrastructure` (EF Core and Identity), `CatCare.Services` (application layer placeholder), and `Cat.Care.Api` (ASP.NET Core API). The React/Vite client lives in `frontend/catcare-client`.

`Cat.Web` and `CatCare.Web` are legacy MVC scaffolds. They are not included in `Cat-care.sln` and are not part of the supported CatCare run path.

## Local development

Requirements: .NET 9 SDK, SQL Server LocalDB (Windows), and Node.js/npm.

1. Start the API:

   ```powershell
   dotnet run --project .\Cat.Care.Api --launch-profile http
   ```

   On startup the API applies the checked-in EF Core migrations, creates the Author and Administrator roles, and idempotently inserts the default article categories. The default LocalDB connection is in `Cat.Care.Api/appsettings.json`.

2. In another terminal, start the React client:

   ```powershell
   cd .\frontend\catcare-client
   npm ci
   npm run dev
   ```

   Vite proxies `/api` requests to `http://localhost:5193`. Set `CATCARE_API_URL` before starting Vite if the API uses a different address.

## Administrator setup

Public registration creates Author accounts only. To bootstrap the first administrator, configure both environment variables before starting the API:

```powershell
$env:CatCare__BootstrapAdmin__Email = "admin@example.com"
$env:CatCare__BootstrapAdmin__Password = "use-a-unique-strong-password"
dotnet run --project .\Cat.Care.Api --launch-profile http
```

The API creates that account and assigns the Administrator role. If both settings are absent, no administrator account is created. If the email already belongs to a non-administrator, startup fails safely instead of granting that account elevated access. Store production credentials in the deployment secret store and remove the bootstrap settings after creating the initial administrator.

For a deployed frontend hosted on a different origin, set `VITE_API_URL` at frontend build time and configure the API's `Cors:AllowedOrigins` list to the exact frontend origin(s). Cookie authentication requires the frontend and API to be same-site under the current cookie policy. Use HTTPS for deployed environments. LocalDB is Windows-only; Docker or deployed environments must set `ConnectionStrings__DefaultConnection` to a reachable SQL Server connection string.

## Publishing workflow

Visitors can browse approved article revisions. Authors can create drafts, edit revisions, submit them for review, and inspect revision history and reviewer feedback. Administrators can approve, request changes, or reject pending revisions. Only approval changes the published revision pointer, so edits under review do not change the public version.

The current database model and migration remain unchanged by the setup and workflow improvements in this branch.
