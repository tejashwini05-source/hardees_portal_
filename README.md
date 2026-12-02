# Hardee's website v1.2.0

The original customer-facing design, hero, navigation, timings, menu card markup, gallery, location, logos and promotional media are retained. Admin-only controls and functional JavaScript have been upgraded. Original menu names, descriptions, sample prices and photos are intentionally preserved; verify them with the restaurant before publishing. No prices or new product photos have been invented.

## Deploy on Vercel
1. Back up your existing MongoDB database. Test in a separate Vercel preview and preferably a separate database before production.
2. Extract the ZIP. Upload the contents of the project root (where `package.json`, `index.html`, `vercel.json` are located) to your repository. Do not upload environment files. Vercel Node.js version: 22.x.
3. In Vercel Project Settings → Environment Variables, configure the five names from `.env.example`: `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`. Use new credentials; the old ZIP included sensitive environment configuration. Rotate the Atlas database user password, JWT secret, admin password, and revoke the old Vercel access token. Do not reuse exposed values. Keep the original database name if you want the existing records; confirm Atlas connectivity and permissions, including creating collections/indexes and using transactions.
4. Run `npm ci` and `npm run build` locally (or in CI); deploy via Vercel. Existing Vercel projects may need the new Node version and project settings updated. If deployment fails, inspect the function logs rather than sharing credentials.
5. Open `/api/health` after deployment. It should return `{"ok":true,"database":"connected"}`. Open the website and sign in as admin.
6. If your database already has menu records, they are retained; no automatic overwrite or seed occurs. For an empty/uninitialized database, choose **Import starter menu** or **Start empty** in the admin portal. A persistent marker prevents the starter menu from reappearing after deleting all products. If the original database was deliberately emptied before this version, choose Start empty. The starter import is transactional and requires a MongoDB deployment that supports transactions (Atlas replica set).
7. Verify creating/editing/deleting a temporary menu item, uploading an image, creating/expiring an offer, sign-out, and viewing the menu from a separate browser. Remove test items before publishing.

## Generate a new password hash and JWT secret
Run `npm ci` first. Generate a JWT secret locally:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Generate a bcrypt password hash without putting a password in the command itself (PowerShell):

```
$env:NEW_ADMIN_PASSWORD = Read-Host 'New admin password' -MaskInput
node -e "console.log(require('bcryptjs').hashSync(process.env.NEW_ADMIN_PASSWORD,12))"
Remove-Item Env:NEW_ADMIN_PASSWORD
```

Use the output as `ADMIN_PASSWORD_HASH`, not the plain password. `Read-Host -MaskInput` requires PowerShell 7. Set variables directly in Vercel. For local use, copy `.env.example` to `.env.local`, fill it in, and use `npm run dev`. Use single quotes around the bcrypt hash in `.env.local`. Never commit the file. Keep secrets in a password manager. Admin authentication supports one configured account; staff login, online ordering/payment, MFA and multiple admin accounts are intentionally not added.

## Admin improvements
- Existing menu and offers retained; explicit one-time transactional starter import for empty DBs.
- Menu search, edit, remove, availability and category selection; View More works for database items and filtered categories.
- JPEG/PNG/WebP upload: browser compresses to JPEG; server validates bytes and stores the image separately in MongoDB with a content-addressed URL. The maximum stored image size is 750 KB. Images are not deleted automatically when products are removed, since more than one item may reference them. Review storage usage and clean unreferenced images only after backup.
- Offers can have an optional expiry in the administrator's local time; expired offers are hidden from public API responses but remain visible in admin. Refresh the page to fetch live changes. Prices remain strings to retain existing price/details formats; no fabricated prices.
- HTTP-only SameSite cookie, expiring/revocable database sessions, login attempt limits, field validation, duplicate checks, same-origin checks and security headers. A unique partial index covers newly created/updated records; old duplicates are not destructively migrated. Existing category assignments remain as saved; new starter categories use corrected heuristics and can be edited manually.
- Recent activity tab records login and mutation events on a best-effort basis; not a tamper-proof audit system. No automatic backup service included; configure Atlas backups as appropriate.

## Local checks
`npm run build` runs syntax checks and six Node tests. `npm run dev` runs a local preview bound to localhost. The public starter menu remains usable without a database and displays a live-data warning if the backend cannot be reached. This can show old sample entries during an outage; confirm availability with the restaurant. Admin database operations require valid MongoDB settings.

A Chromium DOM integration test using a simulated API was also run successfully (menu filters/expansion, login, starter import, search, add/edit/remove, availability, file upload, offer creation, activity, logout and empty-menu rendering). It did not test actual MongoDB transactions, Vercel routing, network video playback, or a live deployment. The environment blocked direct browser navigation; tests loaded HTML/CSS/JS in an isolated browser document. No live environment was changed. Verify the preview deployment before going live.
