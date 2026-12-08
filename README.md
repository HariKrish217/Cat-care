# MewsPaper

**A better world for every cat.**

MewsPaper is an independent publication born out of a love for cats and a desire to understand them better. It brings together stories, experiences, research, and useful knowledge about cat care, behaviour, health, nutrition, and welfare, with an initial focus on Indian Indie cats, including rescued and community cats.

This repository contains the software that powers MewsPaper: a React-based public publication, a private editorial dashboard, and an ASP.NET Core API backed by SQL Server.

> **Project note:** The solution and several project folders retain the original `CatCare` name. MewsPaper is the publication and product name.

## What it does

- **Public publication:** Browse articles, categories, contributor information, references, and featured images.
- **Editorial dashboard:** Sign in as an administrator to create and manage article content.
- **Article revisions:** Keep editorial changes separate from the currently published revision.
- **Review and approval:** Review article revisions before they become public.
- **Static publishing:** Export approved, published content to JSON and supporting discovery files. The public site can then run without the API or database.
- **Image management:** Upload article images or use supported external image URLs. Uploaded images support alternative text, captions, and credits.
- **SEO and discovery files:** Generate a sitemap and robots.txt as part of the publishing/build workflow.

## Architecture

MewsPaper separates the editorial system from the public website.

```text
                    LOCAL EDITORIAL ENVIRONMENT
┌─────────────────────┐       ┌──────────────────────┐
│ React admin UI      │ ────▶ │ ASP.NET Core Web API │
│ Vite                │       │ .NET 10              │
└─────────────────────┘       └──────────┬───────────┘
                                         │
                                         ▼
                               ┌──────────────────────┐
                               │ SQL Server           │
                               │ EF Core + Identity   │
                               └──────────────────────┘
                                         │
                                  Publish / Export
                                         │
                                         ▼
                               ┌──────────────────────┐
                               │ Static content       │
                               │ JSON + images        │
                               └──────────┬───────────┘
                                         │
                                   Git commit / push
                                         │
                                         ▼
                              ┌────────────────────────┐
                              │ GitHub production      │
                              │ branch                 │
                              └───────────┬────────────┘
                                          │
                                      Build / deploy
                                          │
                                          ▼
                              ┌────────────────────────┐
                              │ Cloudflare Workers     │
                              │ Static Assets          │
                              └───────────┬────────────┘
                                          │
                                          ▼
                                   Public website
```

The API and database are used for local editorial work. The public site consumes the exported static content; it does not connect directly to SQL Server and does not require the API to remain online.

## Technology stack

| Area | Technologies |
| --- | --- |
| Public frontend and admin UI | React 19, JavaScript, Vite, React Router |
| Styling | Tailwind CSS |
| Article editor | Tiptap |
| Backend | ASP.NET Core Web API, .NET 10 |
| Data access | Entity Framework Core 10 |
| Database | SQL Server / SQL Server LocalDB for local development |
| Authentication | ASP.NET Core Identity, cookie authentication |
| Static hosting configuration | Cloudflare Workers Static Assets, Wrangler |
| Frontend tests | Vitest, React Testing Library |
| Backend tests | xUnit, ASP.NET Core TestHost |

## Repository structure

```text
Cat-care/
├── CatCare.Core/                 # Domain models and enums
├── CatCare.Infrastructure/       # EF Core, database and Identity
├── CatCare.Services/             # Application services
├── Cat.Care.Api/                 # ASP.NET Core Web API
├── tests/
│   └── CatCare.Tests/            # Backend tests
├── frontend/
│   └── catcare-client/
│       ├── public/
│       │   ├── content/          # Exported article JSON and discovery files
│       │   └── images/           # Public article images
│       └── src/                  # React application
├── scripts/
│   └── database/                 # BACPAC export/import/verification tools
├── Cat.Web/                      # Legacy MVC project
├── CatCare.Web/                  # Legacy MVC project
└── Cat-care.sln
```

`Cat.Web` and `CatCare.Web` are legacy MVC projects and are not part of the supported application run path.

## Getting started

### Prerequisites

- Windows for the documented LocalDB setup
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js](https://nodejs.org/) and npm
- SQL Server LocalDB (installed with the relevant SQL Server / Visual Studio components)
- Git

### 1. Clone the repository

```powershell
git clone https://github.com/HariKrish217/Cat-care.git
cd Cat-care
```

### 2. Configure the database

The development configuration uses SQL Server LocalDB and a database named `CatCareDb`. The default connection string is in `Cat.Care.Api/appsettings.json`.

You can keep this default for local development, or override it for a different SQL Server instance using the `ConnectionStrings__DefaultConnection` environment variable.

The API applies the checked-in EF Core migrations at startup and seeds the required roles and article categories. Use a database you intend for local development; do not point the development API at a production database casually.

### 3. Configure the first administrator

The application does not provide public account registration. Configure the bootstrap administrator before the first API startup:

```powershell
$env:CatCare__BootstrapAdmin__Email = "admin@example.com"
$env:CatCare__BootstrapAdmin__Password = "use-a-unique-strong-password"

dotnet run --project .\Cat.Care.Api --launch-profile http
```

The API creates the configured administrator account if it does not already exist. If the email already belongs to a non-administrator account, startup fails rather than silently granting elevated access.

Keep credentials out of source control. Use a strong, unique password and remove the bootstrap environment variables after the administrator has been created.

### 4. Start the API

From the repository root:

```powershell
dotnet run --project .\Cat.Care.Api --launch-profile http
```

The API's local HTTP address is typically `http://localhost:5193`.

### 5. Start the frontend

Open another terminal:

```powershell
cd .\frontend\catcare-client
npm ci
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Vite proxies `/api` requests to `http://localhost:5193`.

If the API uses a different address, set `CATCARE_API_URL` before starting Vite:

```powershell
$env:CATCARE_API_URL = "http://localhost:5193"
npm run dev
```

## Editorial and publishing workflow

1. Start the local SQL Server instance, API, and React development server.
2. Sign in through the administrator login.
3. Create or edit an article and save it as a draft.
4. Submit the revision for review.
5. Review the revision and approve it when it is ready to publish.
6. Publish the approved revision. The public article is based on the article's published revision pointer; edits to another revision do not replace the public version.
7. Run the static publishing export.
8. Review the generated files and article images, then commit and push the intended public content to the configured deployment branch.

### Export published content

The administrator-only endpoint is:

```http
POST /api/admin/publishing/export
```

The output directory is configured in `Cat.Care.Api/appsettings.Development.json` and currently points to:

```text
frontend/catcare-client/public/content/
```

The export generates or updates:

- `articles/index.json`
- One JSON file per published article under `articles/`
- `categories.json`
- `sitemap.xml`
- `robots.txt`

Only articles whose selected published revision is approved and published are exported. The export also includes the associated contributor details, featured-image metadata, and article references.

## Static site build and deployment

The frontend is configured as a Cloudflare Workers Static Assets project in `frontend/catcare-client/wrangler.jsonc`. The configured Worker name is `mewspaper`; the assets directory is `dist`.

From `frontend/catcare-client`:

```powershell
npm ci
npm run lint
npm test
npm run build
```

The build validates the site's public URL configuration and generates discovery files. Set `VITE_SITE_URL` to the final HTTPS public site URL in the build environment; do not use a localhost URL for a production build.

To deploy with Wrangler after authenticating and configuring the Cloudflare account:

```powershell
npx wrangler deploy
```

If GitHub-based Cloudflare Workers Builds is configured for the production branch, pushing changes to that branch can trigger the build and deployment automatically. Confirm the branch and build settings in Cloudflare before relying on automatic deployment.

**Publishing reminder:** Drafts and unapproved revisions stay in the editorial database. Export and push only when you intend to update the public publication. The public site does not need the local API or SQL Server running.

## Database utilities

PowerShell utilities for controlled SQL Server database handovers are in `scripts/database/`:

- `export-database.ps1` — export a database to a timestamped BACPAC.
- `import-database.ps1` — import a BACPAC into a new staging database by default.
- `verify-database.ps1` — check database connectivity, expected tables, migration history, and relationships.
- `test-database-scripts.ps1` — run the offline safety and input-validation checks.

Read [the database scripts guide](scripts/database/README.md) before using them. These scripts do not provide continuous synchronisation between databases. Treat one database as authoritative at a time, retain rollback copies, and verify a staging import before changing an application's connection string.

## Tests and quality checks

Run backend tests from the repository root:

```powershell
dotnet test .\tests\CatCare.Tests\CatCare.Tests.csproj
```

Run frontend checks from `frontend/catcare-client`:

```powershell
npm run lint
npm test
npm run build
```

## Editorial principles

MewsPaper aims to make useful information about cats more accessible. Personal experiences and opinions should be distinguishable from researched information and professional guidance. Articles about individual animals' health should not be presented as a substitute for advice from a qualified veterinary professional.

## Contributing

Contributions should be focused and explain the reason for the change. For code changes, include relevant tests and verify the frontend build where applicable. Do not commit:

- Connection strings, passwords, API tokens, or other secrets
- Local database files, BACPAC exports, or personal data
- Local environment files or machine-specific configuration

For editorial contributions, preserve clear attribution and source references, and distinguish first-hand experience from professional or veterinary advice.

---

**MewsPaper — A better world for every cat.**
