# MewsPaper static publishing

MewsPaper uses the existing CatCare .NET application as a local editorial system. The administrator signs in locally, manages articles and revisions, and triggers an export. The public React application reads only JSON files under `frontend/catcare-client/public/content`; public visitors do not need the API, SQL Server, or the administrator's PC to be online.

## Local export

1. Start SQL Server/LocalDB and the API from the repository root:

   ```powershell
   dotnet run --project Cat.Care.Api/Cat.Care.Api.csproj
   ```

2. Set `CatCare:BootstrapAdmin` only when creating the initial administrator, then remove it after the account is confirmed.
3. Sign in to the local frontend as an Administrator.
4. Call the administrator-only endpoint from the local admin session:

   ```http
   POST /api/admin/publishing/export
   ```

The development output directory is configured in `Cat.Care.Api/appsettings.Development.json` as `frontend/catcare-client/public/content`. Override `StaticPublishing:OutputDirectory` with an environment variable if the API is started from a different working directory. `StaticPublishing:SiteUrl` controls sitemap URLs; configure it to the real public URL once one exists.

The exporter writes:

```text
public/content/articles/index.json
public/content/articles/<published-slug>.json
public/content/categories.json
public/content/sitemap.xml
public/content/robots.txt
```

Only an article whose status is Published, whose `PublishedRevisionId` is set, and whose `PublishedAt` is set is exported. The selected revision is loaded by that ID, so a newer draft or review revision cannot leak into public files. Internal author details, review records, and revision history are not exported.

## Previewing the public site

Run the frontend from `frontend/catcare-client`:

```powershell
npm run dev
```

The public Home, Articles, article detail, About, and Contact routes read static files. They continue to work when the API is stopped. The local login and editorial dashboard routes still use the API.

To verify filtering, publish one article and export it, then create or edit a draft without publishing it and export again. The draft must not appear in `articles/index.json` or as an article file. Set an existing published article to an unpublished state, export again, and confirm its file is removed and its slug is absent from the index and sitemap. The exporter stages files before committing them and removes stale article JSON after a successful export.

## Publishing updates

After approving a new revision, run the export again. It replaces the static JSON for that slug. Unpublishing or deleting an article causes the next successful export to remove its stale file and index entry. Keep a copy of the generated content if a rollback is needed.

## GitHub and Cloudflare Pages preparation

The export currently stops at generated local files. It does not commit, push, call GitHub, or trigger Cloudflare. Review the generated JSON and metadata, then commit the contents of `frontend/catcare-client/public/content` through a separately approved workflow.

Cloudflare Pages can later build the existing frontend with:

```text
Root directory: frontend/catcare-client
Build command: npm run build
Output directory: dist
```

Set `VITE_SITE_URL` to the selected public HTTPS URL during the Pages build. The public routes then use the generated files bundled into `dist`. No API URL is required for public reading. Keep local administrator routes separate from the public deployment boundary.

## Implemented and future work

Implemented: administrator authorization, published-revision filtering, deterministic JSON article/category exports, stale article cleanup, sitemap and robots generation, static public reading pages, and local preview.

Future deployment work: decide the public domain, review generated content, commit/publish it through an approved GitHub process, configure Cloudflare Pages, and add any future media delivery design. Image uploads, public registration, public submissions, comments, and automatic deployment are outside this implementation.
