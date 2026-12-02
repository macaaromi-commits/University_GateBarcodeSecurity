# PSU Gate Security — Supabase setup
1. Create a fresh Supabase project. Run schema.sql in SQL Editor.
2. Authentication > Users: create a staff account with email/password (confirmed). Copy its UUID. In SQL Editor run: `insert into public.staff(id) values ('PASTE-STAFF-UUID') on conflict do nothing;` Repeat for authorized staff only. Disable public signups if not needed.
3. From the project Connect/API Keys settings, copy Project URL and publishable (or legacy anon) key into config.js. Never use service_role or secret keys in the browser.
4. Serve this folder with VS Code Live Server, or `python -m http.server 8000` and open http://localhost:8000. Deploy the folder to an HTTPS static host for camera access. Internet is needed for Supabase and CDN libraries.
5. Sign in, register a test user, scan the barcode manually or by camera, check directory and logs, change status and test again. Unknown barcodes are logged as Mismatch. Delete preserves logs. All authorized staff have identical permissions; no public student data access. Camera scans stop after each read; restart for the next student. Barcode alone is not proof of identity.
Original styling retained; static examples removed. No live Supabase project was provided, so database execution, browser integration and camera are not live-tested. Directory is limited to 1000 users and dashboard to latest 200 records. Use a test project before real student records.

Updated flow: homepage is public navigation only. Staff sign-in is required on data pages. Registration and edit saves occur only on form.html; directory is read-only except for the link to edit. Existing schema is unchanged.

Registration now displays immediately. Staff credentials are requested only on first save if no session exists. Existing RLS and schema remain unchanged.
