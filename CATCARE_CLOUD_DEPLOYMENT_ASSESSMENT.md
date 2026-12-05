# CatCare cloud-only deployment assessment

This assessment was made from the repository on 3 December 2026. It does not modify source code, migrations, the database, cloud resources, or deployments.

## Proposed production shape

```
Browser
  |
  | HTTPS, same origin: <project>.pages.dev
  v
Cloudflare Pages (React/Vite) + Pages Function (/api/*)
  |
  | HTTPS proxy, authenticated server-to-server request
  v
Azure Container Apps (ASP.NET Core API)
  |
  v
Azure SQL Database

Future: browser/API -> Cloudflare R2 for article images
```

Keeping the browser-facing API path at `/api/*` on the Pages hostname is the recommended authentication design. The Container Apps hostname is an implementation detail and should not become the normal browser API origin.

## 1. Azure SQL compatibility

### Repository findings

| Area | Finding |
| --- | --- |
| EF provider | `Microsoft.EntityFrameworkCore.SqlServer` 9.0.0 |
| DbContext | `ApplicationDbContext`, using `UseSqlServer(...)` |
| Current development database | `CatCareDb` on `(localdb)\\MSSQLLocalDB` |
| Current local engine checked previously | SQL Server 2025 Express, compatibility level 170 |
| Migrations | `20261125050739_InitialCreate`, `20261202180000_AddContentJson` |
| Schema | ASP.NET Core Identity plus articles, categories, revisions, reviews, and references |

The current EF Core model and checked-in migrations are compatible with Azure SQL Database. They use ordinary SQL Server capabilities: identity integer keys, `nvarchar`, `nvarchar(max)`, `datetime2`, `datetimeoffset`, `bit`, foreign keys, conventional indexes, and the filtered unique Identity indexes. Azure SQL Database supports these features.

No migration uses LocalDB-only configuration, SQL Server Agent, FILESTREAM, CLR, linked servers, server-level objects, local filegroups, or another SQL Server Express-only/server-only feature. No schema or migration change is needed solely to move to Azure SQL.

The LocalDB-specific portion is only the current connection string:

```text
Server=(localdb)\MSSQLLocalDB;Database=CatCareDb;Trusted_Connection=True;TrustServerCertificate=True;
```

That connection string must not be used by a Linux container. Supply Azure SQL configuration through Container Apps secrets/environment variables instead. A production connection must encrypt transport and validate the certificate, for example with either SQL credentials kept in a Container Apps secret or Microsoft Entra/managed-identity authentication:

```text
ConnectionStrings__DefaultConnection=Server=tcp:<server>.database.windows.net,1433;Initial Catalog=CatCareDb;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;...
```

Authentication choice changes the final connection string; it does not require changing EF Core or the model. Prefer managed identity for the API once its Azure SQL permissions have been provisioned, so a database password is not stored in the container.

### Important deployment behaviour

`Program.cs` currently runs `Database.MigrateAsync()` on every application startup, then seeds roles/categories and optionally bootstraps an administrator. It will technically apply the existing migrations to Azure SQL, but that is not a good cloud production migration policy: multiple replicas or a restart can race, and the ordinary application identity needs schema-altering rights.

Before production deployment, change this to a controlled, single-run migration process (for example a reviewed CI/CD job or a Container Apps Job) and give the running API only normal data permissions. This is a required future code/operational change; it is not made by this assessment.

### Safe data migration

Use a BACPAC only for a coherent, quiesced copy of the source. Microsoft documents `SqlPackage` export/import as a portability route between SQL Server and Azure SQL; import creates a new or empty target database. [SqlPackage portability](https://learn.microsoft.com/en-us/sql/tools/sqlpackage/sqlpackage) and [Azure SQL BACPAC import](https://learn.microsoft.com/en-us/azure/azure-sql/database/database-import?view=azuresql) describe the supported process.

1. Inventory the source (`CatCareDb` on LocalDB or Express) and take a tested backup/export. Treat the `.bacpac` as sensitive because it contains Identity users, password hashes, roles, article content, and feedback.
2. Create a disposable Azure SQL test database first. Do not run EF migrations into it before importing the BACPAC: import expects a new/empty target.
3. Export the quiesced source with current `SqlPackage`/SSMS to a BACPAC and import it into the test target. The BACPAC carries both the user tables and `__EFMigrationsHistory`.
4. Validate row counts and representative records for `AspNetUsers`, roles/user-role links, categories, articles, article revisions, reviews, references, and `__EFMigrationsHistory`. Verify a copied user can sign in and an approved revision is public.
5. Rehearse the API against the test Azure SQL database using a non-production secret. Verify Identity, author workflow, administrator workflow, and public reads.
6. For cutover, stop writes to the source, make a final consistent export, import into a fresh production Azure SQL database, repeat validation, then switch the API connection secret. Do not import into a database already populated by another migration path.
7. Retain the source database read-only until backup, restore, and production validation have succeeded.

There are currently no article upload files in the application to migrate. `FeaturedImagePath` is a user-supplied URL/path string, so its availability remains the responsibility of whatever external host is named in existing data.

## 2. Docker readiness

The API can be containerised without restructuring the solution. It already has a multi-stage Dockerfile at `Cat.Care.Api/Dockerfile` and targets .NET 9.

| Item | Assessment |
| --- | --- |
| Dockerfile location | Keep it at `Cat.Care.Api/Dockerfile` |
| Build context | Repository root: `docker build -f Cat.Care.Api/Dockerfile .` |
| SDK image | `mcr.microsoft.com/dotnet/sdk:9.0` |
| Runtime image | `mcr.microsoft.com/dotnet/aspnet:9.0` |
| Application port | Configure Kestrel to listen on `8080`; ACA ingress targets `8080` |

The current Dockerfile has one build-readiness issue: it copies only `Cat.Care.Api.csproj` before `dotnet restore`, even though that project references `CatCare.Core`, `CatCare.Infrastructure`, and `CatCare.Services`. A normal root-context Docker build should first copy all four project files at their repository paths, then restore, then copy the rest of the source. Add a `.dockerignore` at the same time to exclude `bin`, `obj`, frontend `node_modules`, `.git`, and other non-build artifacts. Those corrections are required before an independent CI/container build, but are intentionally not implemented here.

Recommended runtime configuration:

```text
ASPNETCORE_ENVIRONMENT=Production
ASPNETCORE_URLS=http://+:8080
ConnectionStrings__DefaultConnection=<Container Apps secret reference>
Cors__AllowedOrigins__0=https://<project>.pages.dev
CatCare__BootstrapAdmin__Email=<one-time secret, if needed>
CatCare__BootstrapAdmin__Password=<one-time secret, if needed>
```

Do not put production credentials, the Azure SQL connection string, Pages proxy origin secret, or bootstrap administrator password in `appsettings.json`, image layers, repository files, or `VITE_*` variables. Store them as Container Apps secrets and map only the necessary ones to environment variables. Remove the bootstrap administrator secrets after the first administrator is confirmed.

Apply EF migrations separately from the long-running API container, as noted above. The migration job should run once per release with an identity allowed to change schema; the API should not auto-migrate when it scales from zero.

## 3. Azure Container Apps Consumption

Azure Container Apps Consumption is a viable host for the API. It removes the Windows PC, IIS, SQL Express, and tunnel availability dependency while retaining the existing .NET/EF/Identity architecture.

Recommended initial configuration:

| Setting | Recommendation |
| --- | --- |
| Environment | One Container Apps environment in a region near the intended audience and Azure SQL region |
| Image | Versioned .NET 9 API image from a registry |
| CPU/memory | Start conservatively (for example 0.25 vCPU / 0.5 GiB), load-test, then measure and tune |
| Ingress | External HTTP ingress, target port `8080`, HTTPS only at the ACA hostname |
| Scale | `minReplicas: 0`, sensible `maxReplicas` such as 1–3 for an initial public site |
| Secrets | Connection string or Entra config, one-time bootstrap credentials, proxy-auth secret if added |
| Logging | Enable useful, bounded application/platform logs and set retention deliberately |

External ingress gives the app a public HTTPS endpoint on port 443 while mapping to the container target port; configure the target port explicitly. [Azure Container Apps ingress guidance](https://learn.microsoft.com/en-us/azure/container-apps/ingress-how-to) covers this model.

Add an application health endpoint such as `/healthz` (with a lightweight readiness check) before deployment and configure startup, readiness, and liveness HTTP probes to use it. No such endpoint exists in the current API; relying only on a TCP port check would miss a broken application or database readiness state. [Azure Container Apps health probes](https://learn.microsoft.com/en-us/azure/container-apps/health-probes) documents the available probes.

### Scaling to zero implications

`minReplicas: 0` reduces idle compute usage but introduces cold starts on the first request after idle. It also makes these current issues material:

- The container filesystem is ephemeral. Persist ASP.NET Core Data Protection keys outside the replica, otherwise a new replica invalidates existing Identity cookies.
- Startup migration is unsafe on repeated starts; use the controlled migration procedure instead.
- The first request must establish an Azure SQL connection, so the Pages Function/client needs a clear loading/error experience and reasonable request timeout.

Use a shared durable Data Protection key store and protect it with an appropriate Azure identity/key-encryption arrangement before allowing logins. Also configure forwarded headers only for the known ACA proxy chain, before HTTPS/cookie-sensitive middleware.

### Registry and network choices

An image registry is required. A private Azure Container Registry is operationally straightforward but is a separately billable resource; Container Apps can authenticate to ACR with a managed identity instead of an admin credential. [ACA managed-identity image pulls](https://learn.microsoft.com/en-us/azure/container-apps/managed-identity-image-pull) documents that integration. A public registry can avoid private-registry pull credentials, but public image availability and supply-chain controls must be acceptable. A private third-party registry similarly needs managed credentials.

For Azure SQL networking, decide deliberately between a public Azure SQL endpoint with least-privilege firewall/network rules and private networking. Private endpoints/VNet integration increase complexity and can add charges. Do not use a broad, permanent Internet database exposure merely to make the container connect.

## 4. Cloudflare Pages and Identity authentication

The current frontend is well positioned for a same-origin proxy:

- `src/api.js` uses `credentials: "include"`.
- With `VITE_API_URL` unset, it calls relative `/api` URLs.
- Vite's current development proxy already forwards `/api` to the local API.

Deploy the static site to Cloudflare Pages with `npm run build` and output directory `dist`. Keep `VITE_API_URL` unset in the production Pages build. Add a Pages Function for `/api/*` that reads an unexposed Pages secret such as `CATCARE_API_ORIGIN` and forwards requests to the ACA HTTPS hostname.

The proxy must preserve method, body, query string, relevant headers, the incoming `Cookie` header, status, response body, and **all** `Set-Cookie` headers. It must not cache API responses, especially authenticated/mutating responses. Cloudflare documents the Functions request/fetch APIs and multiple `Set-Cookie` handling in [Pages Functions](https://developers.cloudflare.com/pages/functions/api-reference/) and [Workers response headers](https://developers.cloudflare.com/workers/runtime-apis/response/).

The browser then sees only `https://<project>.pages.dev/api/...`; Identity cookies are first-party/same-origin to that host and the existing `credentials: "include"` client behavior continues to work. Browser CORS is not involved in this normal flow. Keep `Cors__AllowedOrigins` narrow anyway for deliberate direct-API/admin testing; never combine `AllowCredentials` with a wildcard origin.

Before public sign-in, make these source changes in a later approved implementation:

1. Set the Identity cookie's `SecurePolicy` to `Always`.
2. Explicitly use `SameSite=Lax` for this same-origin proxy model. Only use `SameSite=None; Secure` if the browser intentionally makes cross-site API calls.
3. Persist and protect ASP.NET Core Data Protection keys outside the container.
4. Add trusted forwarded-header handling before HTTPS-sensitive middleware.
5. Add anti-forgery protection or robust Origin/CSRF validation for cookie-authenticated state-changing endpoints.
6. Add a narrow proxy-to-ACA protection mechanism (for example a shared secret checked by the API) so the public ACA URL is not an unintended alternate browser API surface.

No purchased domain is required for an initial test: the Pages `pages.dev` hostname can be the same-origin public site, while the ACA generated FQDN remains the Function origin. A custom domain is still recommended later for product identity and stable cookie/domain policy.

## 5. Future image storage: Cloudflare R2

The application has no file upload endpoint today. It accepts an optional featured-image URL and returns that stored string; it does not use `IFormFile`, `UseStaticFiles`, a media controller, or local article-image storage.

For a future R2 implementation:

1. Add a small authenticated API endpoint that authorizes the author, validates file signature/MIME, dimensions, size, and allowed raster formats, and allocates a non-guessable object key such as `articles/<article-id>/<guid>.webp`.
2. Prefer a short-lived, constrained S3-compatible presigned upload URL so the browser uploads directly to R2 rather than transferring large files through ACA. Confirm the upload server-side before associating the object key with a revision.
3. Resize/recompress and strip unnecessary metadata in a controlled processing path; do not trust a browser-provided MIME type or filename. Reject active formats such as SVG unless a dedicated sanitization design exists.
4. Store an object key (or controlled canonical delivery URL), not an absolute server path and not an arbitrary author-supplied source URL.
5. Deliver images through a deliberately configured public delivery hostname or a controlled signed-access path. Set immutable cache headers only after an object is finalized; never overwrite an existing object key.
6. Add lifecycle rules for abandoned uploads and authorization checks for replacement/deletion.

This separates durable media from the ephemeral API container and avoids committing uploads to the repository. It must be designed, costed, and implemented later; no upload behavior is introduced by this assessment.

## 6. Free-tier and billing assessment

The architecture can be inexpensive for a low-traffic demo, but it is **not safely describable as guaranteed ₹0/month**. An Azure subscription/payment method is normally required to create and run the relevant resources, and every usage-based service needs budget alerts and an explicit overage decision.

| Service | Relevant free allowance / low-cost aspect | Possible billing or requirement |
| --- | --- | --- |
| Cloudflare Pages | Static hosting is suitable for this small Vite site; the `pages.dev` hostname needs no domain purchase | Function/request limits and plan rules apply; custom domains are extra only if purchased |
| Cloudflare Pages Function | Can proxy the browser's `/api/*` path | Function requests/CPU limits and current plan terms apply; do not assume unlimited free proxy traffic |
| Azure Container Apps Consumption | Per Azure subscription/month: first 180,000 vCPU-seconds, 360,000 GiB-seconds, and 2 million ingress requests are free | Running replicas beyond grants, nonzero minimum replicas, excess requests, logs, VNet/networking, registry, and related services can bill |
| Azure SQL Database | Azure's current free-account/offer terms may provide a limited Azure SQL serverless allowance; it must be confirmed in the actual subscription/region/SKU before creation | Compute, storage, backups, networking, and continuation after any offer/allowance can bill; serverless pause/cold behavior is not a substitute for a tested production budget |
| Azure Container Registry | Convenient private registry with managed identity | Separately priced; no need to assume it is free |
| Cloudflare R2 (future) | R2 has a free usage tier for storage and operations | Account/payment-plan eligibility, operations, storage/egress rules, and exceeded usage must be checked at implementation time |
| Domain | Not required initially | A future custom domain is a recurring external purchase |

Microsoft's current ACA Consumption grants and billing meters are documented in [Billing in Azure Container Apps](https://learn.microsoft.com/azure/container-apps/billing). They are grants, not a spending cap. Configure Azure Cost Management budgets/alerts before load testing; alerts do not automatically stop charges.

For an absolute no-payment-method, no-overage requirement, do not create this Azure design yet. For a small portfolio/demo with a payment method, strict budgets, scale-to-zero, bounded logs, and low traffic, it can plausibly remain near ₹0, but no provider's free allowance promises a permanent ₹0 production service.

## 7. Cloud-only migration and deployment plan

1. **Database preparation.** Choose the Azure SQL region/SKU and authentication model; establish least-privilege logical-server networking. Create no schema through the app yet. Decide managed identity versus SQL authentication and prepare secrets/permissions.
2. **Data migration rehearsal.** Quiesce a copy of LocalDB/Express, export a protected BACPAC, import into a fresh disposable Azure SQL database, and validate schema, migration history, Identity, and workflow data.
3. **Production data migration.** Schedule a write freeze, take a final consistent BACPAC export, import into a fresh production Azure SQL database, validate counts and login/workflow behavior, and retain the source read-only until recovery checks pass.
4. **Docker configuration.** Correct the Dockerfile's multi-project restore copy order, add `.dockerignore`, build from the repository root, tag immutable image versions, and test the image locally with production-like environment variables. Do not bake secrets into the image.
5. **Migrations.** Replace startup migrations with a reviewed one-off migration step/job. Run it before releasing an API revision and ensure the running API identity has no schema-change permissions.
6. **Azure deployment.** Create the Container Apps environment, registry choice, API container app, external ingress to `8080`, health probes, scale limits, secrets, monitoring, and a shared Data Protection key store. Use the ACA HTTPS FQDN only as the proxy origin.
7. **Cloudflare Pages configuration.** Connect the repository, use `npm run build` and `dist`, leave `VITE_API_URL` empty, and add a Pages Function `/api/*` proxy using a Pages secret for the ACA origin. Preserve cookies and `Set-Cookie`; disable API caching.
8. **Authentication and security.** Implement secure/Lax cookies, durable Data Protection, forwarded headers, CSRF/origin protection, removal of bootstrap admin secrets, restricted CORS, and proxy-to-ACA protection. Test registration, login, session persistence after scale-to-zero/revision restart, logout, Author permissions, and Administrator permissions through the Pages hostname.
9. **Image-storage preparation.** Create no upload feature until the R2 design, lifecycle, validation, and cost model are approved. When approved, implement object-key storage and constrained direct upload as described above.
10. **Production testing.** Test all public reading, author drafting/submission, reviews, revisions, error handling, cold starts, database restore, deployment rollback, Pages Function cookie forwarding, mobile flows, and alert thresholds. Confirm no SQL endpoint, secret, or alternate unauthenticated API path is exposed.

## Recommendation: cloud-only versus hybrid

| Choice | Best fit | Trade-off for this repository and budget |
| --- | --- | --- |
| Cloud-only: Pages + ACA + Azure SQL | Recommended if reliable availability, no home-PC dependency, and a payment method/overage monitoring are acceptable | Technically clean and operationally stronger. The existing schema is compatible, but it requires a few targeted production-hardening changes and cannot guarantee ₹0 forever. |
| Hybrid: Pages + tunnel + Windows API/SQL Express | Best only when the hard priority is avoiding cloud database/container charges and the PC can remain online | Lower direct hosting spend, but uptime, power/network failure, tunnel operations, patching, backups, Windows security, and a future stable hostname become the operator's responsibility. |

For CatCare, choose **cloud-only** if it is a public service and you accept a paid Azure account plus strict cost controls. Choose **hybrid** only if “₹0 with no possibility of billable cloud overage” outweighs availability and maintenance. The present codebase does not need an architectural rewrite for either path; the cloud path's essential follow-up work is deployment hardening, not a new application design.

## Explicit non-actions

No source files, Dockerfile, migrations, database, cloud resources, image uploads, or deployments were changed by this assessment.
