# Neon + Vercel deployment

1. In Vercel, import this project and use the included `vercel.json` configuration (Vite builds to `dist`; API functions are under `api/`).
2. In the Vercel project **Settings → Environment Variables**, add `DATABASE_URL` using the Neon connection string, and `VITE_AUTH_MODE=production`. Add both for Production and Preview as needed. Never use the URL in a `VITE_` variable or commit it.
3. Redeploy after setting variables. The API creates its PostgreSQL tables/indexes on first request. The runtime PostgreSQL role needs permission to create tables/indexes, or have an administrator provision them first.
4. Test account registration, login, logout, progress save, and login from a second browser/device. Existing local demo accounts/progress do not automatically transfer; sign up and progress on the server is account-specific.

`npm run dev:full` can run the combined local server, which reads `.env` if present. Do not expose `.env`. Production sessions use a random opaque HttpOnly, Secure, SameSite cookie; only its SHA-256 digest is stored in PostgreSQL. Passwords are hashed with bcrypt.