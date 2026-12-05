# CatCare deployment readiness: Windows API + Cloudflare Pages

This assessment was made from the repository on 3 December 2026. It does not change the database, execute migrations, deploy the application, create an upload directory, or expose SQL Server.

## Recommended production shape

```
Browser
  |
  | HTTPS, same origin: <project>.pages.dev
  v
Cloudflare Pages static React site
  |
  | /api/* and, after uploads exist, /media/*
  v
Cloudflare Pages Function proxy
  |
  | outbound-only Cloudflare Tunnel
  v
IIS on the Windows PC -> ASP.NET Core API -> SQL Server Express
                                           -> C:\CatCareData\Uploads
```

Keep SQL Server Express bound locally. Only the tunnel connector makes outbound connections; never create an Internet-facing SQL Server port or firewall rule.

## 1. Database compatibility

### Current state

| Item | Finding |
| --- | --- |
| EF provider | `Microsoft.EntityFrameworkCore.SqlServer` 9.0.0 |
| EF configuration | `UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection"))` |
| Development connection | `Server=(localdb)\MSSQLLocalDB;Database=CatCareDb;Trusted_Connection=True;TrustServerCertificate=True;` |
| Existing database | `CatCareDb` |
| Current engine | SQL Server 2025 Express, 17.0.4025.3, 64-bit |
| Current compatibility level | 170 |
| Checked-in migrations | `20261125050739_InitialCreate` and `20261202180000_AddContentJson` |

The only LocalDB-specific part is the connection-string server name, `(localdb)\MSSQLLocalDB`. Entity Framework configuration, entities, and migrations do not depend on LocalDB.

The migrations use standard SQL Server features: `nvarchar`, `datetime2`, identity columns, indexes, foreign keys, filtered unique indexes from ASP.NET Identity, and `nvarchar(max)`. SQL Server Express supports all of them. No code or migration changes are needed to use the existing migrations with Express.

The API currently calls `Database.MigrateAsync()` during every startup, then seeds roles and categories. That works technically, but production deployment should use a controlled migration step or gate automatic migrations to development. The deployment account should have schema-change rights only for that step; the IIS application-pool account should have normal application data permissions afterwards.

### Required production configuration

Install SQL Server Express as a separate instance from LocalDB. Keep LocalDB and its connection string for development. Configure the hosted API through a secret or machine-level environment variable, never a committed production connection string. Example for a default Express instance using Windows authentication:

```text
ConnectionStrings__DefaultConnection=Server=.\SQLEXPRESS;Database=CatCareDb;Trusted_Connection=True;TrustServerCertificate=True;
```

The chosen IIS application-pool identity must have access to `CatCareDb`. If SQL authentication is selected instead, store its password only in a protected environment-variable or secret mechanism. Do not expose the SQL Server TCP listener beyond the PC.

## 2. Article image storage

### Current state

CatCare does not currently implement article image upload, local image storage, or local image retrieval.

- `ArticleRevision.FeaturedImagePath` is an optional `nvarchar(max)` string.
- The edit screen accepts a **Featured image URL** and sends it as `featuredImagePath`.
- Public and administrator API responses return that string unchanged.
- The React article-detail page assigns it directly to an `<img src>`.
- There is no `IFormFile`, upload endpoint, image processing, `wwwroot` article-image directory, `UseStaticFiles`, `FileProvider`, or media controller in `Cat.Care.Api`.
- Repository images are UI assets only: the homepage hero and favicon. They are not article images.

Therefore there are no current local article-image files to move. Existing `FeaturedImagePath` values are URLs or arbitrary paths supplied by an author; their availability is external to this repository.

### Required upload design

When local uploads are introduced, use `C:\CatCareData\Uploads` as the persistent root. Do not place author uploads in the repository, publish directory, `wwwroot`, or a temporary directory because those locations are replaced during deployment.

Implement the following narrow changes together:

1. Add an authenticated upload endpoint for Authors.
2. Validate extension, MIME signature, dimensions, and a strict size limit; reject SVG and other active content.
3. Generate a server filename such as a GUID plus a permitted extension. Never use the original filename as a path.
4. Resize and recompress accepted raster images before writing them under `C:\CatCareData\Uploads`.
5. Save a relative public media path, for example `/media/<generated-file>.webp`, in `FeaturedImagePath`; never store an absolute Windows path in the database or expose it to the browser.
6. Configure a static-file provider or a read-only media controller mapping `/media/*` to that directory. Grant Modify permission only to the application identity and administrators; browsers receive read-only HTTP access.
7. Route `/media/*` through the same Pages proxy as `/api/*`, and set safe cache headers for immutable media.

The application has no upload flow today, so this is a future feature rather than a migration task.

## 3. Authentication, networking, and Cloudflare Pages

### Current state

Authentication uses ASP.NET Core Identity and its application cookie.

- Registration: `POST /api/auth/register`; it always creates an `Author` account.
- Login: `POST /api/auth/login`; `PasswordSignInAsync` issues the Identity cookie.
- Current session: `GET /api/auth/me` with `[Authorize]`.
- Logout: `POST /api/auth/logout` with `[Authorize]`.
- Administrative review routes are protected by `[Authorize(Roles = "Administrator")]`.
- Author article routes are protected by `[Authorize(Roles = "Author")]`.
- Roles are seeded as `Author` and `Administrator`.
- The first administrator is created only when both `CatCare__BootstrapAdmin__Email` and `CatCare__BootstrapAdmin__Password` are configured at startup. Remove those settings after the account exists.

The cookie is `HttpOnly`, but its secure policy is currently `SameAsRequest`, which is a local-development setting. CORS currently allows only `http://localhost:5173`, with credentials enabled. The client uses `credentials: "include"` and defaults to relative `/api` requests because `VITE_API_URL` is empty.

### Recommended same-origin proxy

Use a Pages Function to proxy `/api/*` to the tunnel endpoint. Build the frontend with `VITE_API_URL` unset, so browser requests stay at `https://<project>.pages.dev/api/...`. This keeps the browser-visible API same-origin with the Pages site and lets the auth cookie be issued for the Pages host. It avoids fragile third-party/cross-site cookie behavior and means browser CORS is not involved in normal production requests.

The Pages Function must:

1. Construct the tunnel-origin URL from a Pages secret such as `CATCARE_API_ORIGIN`; do not commit it to the frontend bundle.
2. Forward method, body, relevant request headers, and the incoming `Cookie` header.
3. Return the API status, body, and response headers.
4. Preserve every `Set-Cookie` header. Cloudflare Workers `Headers` supports retrieving all Set-Cookie values, which matters for Identity cookies.
5. Never cache authenticated or mutation responses. Responses with `Set-Cookie` are automatically unsuitable for caching, but the Function should still avoid adding cache directives for `/api/*`.
6. Proxy `/media/*` too once local uploads are implemented.

Cloudflare Pages Functions can handle `/api/*` and delegate other requests to static assets. Cloudflare documents this routing pattern and also documents its Function `fetch()` API and multi-value `Set-Cookie` handling. [Pages Functions advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/), [Pages Functions API](https://developers.cloudflare.com/pages/functions/api-reference/), and [Workers response headers](https://developers.cloudflare.com/workers/runtime-apis/response/) cover those mechanics.

For the API, make these production-only changes before enabling sign-in through the proxy:

1. Set `options.Cookie.SecurePolicy = CookieSecurePolicy.Always`.
2. Explicitly choose `SameSite=Lax` for the same-origin proxy design. Do not set `SameSite=None` unless the browser will intentionally call a different API origin over HTTPS.
3. Persist ASP.NET Core Data Protection keys outside each published release, for example under `C:\CatCareData\DataProtectionKeys`, protected for the IIS application-pool identity. Without persisted keys, a restart invalidates every login cookie. Microsoft documents this requirement for IIS-hosted cookie authentication. [ASP.NET Core on IIS](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/iis/?view=aspnetcore-9.0)
4. Configure forwarded headers correctly for the trusted IIS/tunnel proxy chain before HTTPS-sensitive middleware. Do not trust forwarded headers from arbitrary Internet clients.
5. Keep CORS locked to the exact Pages origin for any direct-browser fallback. It is unnecessary for the same-origin proxy path, but should not be broadened to `*` because cookies are in use.
6. Add CSRF protection or an equivalent origin validation strategy for cookie-authenticated state-changing endpoints before public release.

With no custom domain, the Pages site can use its `pages.dev` hostname. A permanent public backend endpoint still needs a stable tunnel hostname. A temporary quick-tunnel URL is unsuitable for a public deployment because it changes; obtain a domain later or otherwise arrange a stable, protected tunnel origin. The tunnel must expose only the API's local HTTP listener, never SQL Server.

## 4. Windows hosting recommendation

Use **IIS with the ASP.NET Core Hosting Bundle** for this project.

| Option | Assessment |
| --- | --- |
| IIS | Recommended. It provides process lifecycle management, restart behavior, logs, a dedicated application-pool identity, and standard ASP.NET Core Windows hosting. It is the lowest-maintenance fit for one Windows PC. |
| Windows Service | Viable for Kestrel behind the tunnel, but requires service registration, account permissions, restart policy, logging, and explicit Data Protection configuration. Use it only if avoiding IIS is a deliberate operational preference. |
| Scheduled Task | Not recommended. It is workable for a manual developer start, but does not provide the process supervision and lifecycle behavior needed for a public API. |

Publish the API into a dedicated deployment directory, for example `C:\CatCare\Api`. Give the IIS application-pool identity access only to that directory, `C:\CatCareData\Uploads` when uploads are added, `C:\CatCareData\DataProtectionKeys`, and the SQL Express database. Keep Anonymous Authentication enabled and Windows Authentication disabled: CatCare uses its own Identity cookie rather than Windows sign-in.

IIS handles ASP.NET Core process management through WAS and the ASP.NET Core Module. See [Microsoft's IIS hosting guidance](https://learn.microsoft.com/en-us/aspnet/core/host-and-deploy/iis/?view=aspnetcore-9.0).

## 5. Implementation order

1. Install SQL Server Express; create an empty production `CatCareDb`; configure a dedicated application identity and local-only SQL access.
2. Take a LocalDB backup/export if its development data must be copied. Review it separately before importing into production; do not point production at LocalDB.
3. Configure the production SQL Express connection string as a protected machine/IIS environment setting.
4. Apply the existing EF migrations once through a controlled deployment step. Verify schema, roles, and categories; then avoid running migrations automatically on every public API start.
5. Install IIS and the .NET 9 ASP.NET Core Hosting Bundle. Publish the API to `C:\CatCare\Api`, create a dedicated application pool, and grant only the needed NTFS and database permissions.
6. Add production configuration for persistent Data Protection keys, secure cookies, trusted forwarded headers, and CSRF/origin protection.
7. Add the Pages Function proxy for `/api/*`. Keep `VITE_API_URL` empty in the Pages production build, configure the tunnel origin as a Function secret, and test register, login, `/api/auth/me`, logout, Author access, and Administrator access through the Pages hostname.
8. Establish a stable Cloudflare Tunnel hostname. Do not use a changing quick-tunnel URL for production and do not open SQL Server or the API directly to the Internet.
9. Implement the upload feature as described above, using `C:\CatCareData\Uploads`, then add `/media/*` proxying and test persistence through an API/IIS restart and a redeploy.
10. Remove the bootstrap-administrator password setting after creating and confirming the first administrator. Configure backups for SQL Express, uploads, and Data Protection keys before public launch.

## Explicit non-actions in this assessment

No database was altered, no migration was applied, no migration file was modified, no upload directory was created, and no hosting or tunnel configuration was deployed.
