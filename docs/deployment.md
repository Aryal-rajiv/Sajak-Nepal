# Deployment

Not yet exercised against real hosting accounts; follow it as a plan and correct it the first time.

1. **MongoDB Atlas:** create a cluster and a database user limited to `readWrite` on the `sajag` database. Turn on
   backups before storing real data.
2. **API (Render, Railway or similar), from the repository root:**
   - Build: `npm ci --include=dev && npm run build -w backend`
   - Start: `npm start -w backend`
   - Health check: `/api/v1/health`
   - Environment: every variable in `backend/.env.example`, with `NODE_ENV=production`. The API refuses to start
     without SMTP or with a non-HTTPS `FRONTEND_URL`.
3. **Website (Vercel), from the repository root:** put the API's address in `vercel.json`, then deploy. Vercel
   forwards `/api` to the API, so the browser sees a single origin.
4. **`TRUST_PROXY_HOPS`:** set it to the number of proxies in front of the API (Vercel, plus your host's own). To
   check, sign in and compare the address in the audit log with your real one. If it is too low, all visitors share
   one rate limit. If it is too high, attackers can fake their address.
5. **First administrator:** run `npm run seed:admin` from your computer with `MONGODB_URI` pointing at Atlas.

To make audit logs tamper-resistant even if the API is compromised, give its database user a custom role without
`update` and `remove` on `auditLogs`.
