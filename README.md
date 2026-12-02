# PSU Gate Security — no staff login (demo only)

1. Run schema.sql in the existing Supabase project's SQL Editor. It preserves existing records and replaces the staff-only policies and functions.
2. Open index.html with VS Code Live Server. The configured project URL and publishable key are retained.
3. Register User opens the form immediately. Save User inserts a new record, or updates an existing record when opened via Edit. The form clears after a successful new registration.
4. Directory, scanner and dashboard work without staff login. Delete is not exposed.

WARNING: This is a public demo configuration. Anyone with the public key can read student records and contact numbers, modify accounts and submit scan logs. Use a separate demo project with fictional data only; do not use with real student records or actual gate security. RLS stays enabled but read policies are intentionally public. Existing staff tables are left untouched. No live database changes or transaction tests were performed.
