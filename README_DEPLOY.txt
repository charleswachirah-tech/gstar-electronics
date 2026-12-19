GSTAR ELECTRONICS — Android installable shop app
================================================

WHAT IS INCLUDED
- Installable Progressive Web App (PWA) for Android Chrome.
- Offline-first records stored in IndexedDB on the phone.
- Product inventory, clickable low-stock list, temporary purchase planning, stock-in, sales, gross profit, expenses and reports.
- CSV export and full JSON backup/restore.
- Optional private cloud sync using Supabase.
- Includes your supplied 13 Dec 2026 backup on first launch: 125 products, 31 sales, 17 stock purchases and 2 expenses.
- Existing local records are never replaced by the bundled starter backup. The bundled backup is used only when the app database is empty.
- Searchable product selection when recording sales and stock-in; sales filtering/sorting; sale and expense editing; filtered reports and gross-profit reserve calculation.
- Purchase Planning is a temporary list: planned items can be edited, removed or marked purchased. It never changes stock or profit. Use Add Stock separately when goods arrive.

IMPORTANT DEPLOYMENT NOTE
This is a PWA, not a signed APK. It installs from a secure HTTPS website using Chrome's "Add to Home screen" / "Install app". A public HTTPS host is required. No hosting account or cloud project credentials were supplied, so this package is prepared for deployment but is not yet live and cloud sync is not yet connected.

DEPLOY THE APP
1. Create a free account at a static host such as Netlify or Cloudflare Pages.
2. Extract this ZIP, then upload the complete contents of the extracted folder (not the ZIP itself if the host asks for a folder) as a static site.
3. The host will provide an HTTPS URL.
4. Open that URL in Chrome on your Android phone.
5. Use Chrome menu > Install app (or Add to Home screen).
6. Open the installed GSTAR app. It works offline after the first successful load.

ENABLE ONLINE BACKUP / SYNC
1. Create a Supabase project.
2. Open SQL Editor in Supabase and run the full contents of supabase_schema.sql.
3. In Supabase Authentication, create your private user using your email and a password.
4. Copy the Project URL and anon/public key from Project Settings > API.
5. In the app, open Sync & Backup, enter the Project URL and anon/public key, then Save settings.
6. Enter your email and password and press Sign in.
7. Press Sync now. The app saves locally first and syncs to your private account when online.
8. Never use or share the Supabase service_role key. Only use the anon/public key.

DATA SAFETY
- Keep regular JSON backups using Download backup.
- Clearing browser/site data or uninstalling may remove local-only records that have not synced. Back up first.
- Use one phone/device at a time for the first version. Concurrent edits on multiple devices are not yet conflict-proof.
- This is a starter management app. Verify stock quantities and buying/selling prices before using its figures for business decisions.
- Gross profit is calculated from the product buying price stored at the time of sale. Expenses are subtracted to show a simple net-profit estimate.
