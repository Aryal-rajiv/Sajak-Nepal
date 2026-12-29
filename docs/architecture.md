# Architecture

## Request flow

`route → middleware (rate limit, authentication, permission) → controller → service → model`

- **Controllers** validate input with a schema from `shared/` and shape the response. No business rules.
- **Services** hold business rules, transactions and audit records. They return explicit views and never raw
  documents, so a new database field stays private until someone adds it to a view.
- **Errors** thrown as `AppError` reach the client; everything else becomes a generic 500 and is logged.

Responses are always `{ success: true, data, meta? }` or `{ success: false, error: { code, message, details? } }`.
The website translates `code`, and validation messages are themselves translation keys.

## Permissions

`shared/src/permissions.ts` is the only place that maps roles to permissions. The API enforces it on every request
using the current role in the database, so a role change or suspension applies immediately. The website uses the
same map only to decide what to show.

| Role | Phase 1 abilities |
|---|---|
| Citizen, volunteer | Apply to register an organization (email must be confirmed) |
| Organization member, hospital staff, local authority | Own account and organization only |
| Verification officer | View all organizations |
| National administrator | Verify organizations, manage non-administrator users, read the audit log |
| Super administrator | All of the above, and manage administrators |

Nobody can change their own role or decide on their own organization.

A user's `district` is self-declared. **Never use it to grant access.** When local authorities get district-scoped
access, add a separate jurisdiction field that only administrators can set.

## Sessions

- The access token (15 minutes) lives in page memory. The refresh token is an HttpOnly, SameSite=Strict cookie.
- Each refresh replaces the token. Reusing an old one revokes the session, except within 20 seconds, because two
  browser tabs can refresh at the same moment.
- Website and API share one origin, so there is no CORS configuration.

## Collections

| Collection | Notes |
|---|---|
| `users` | Unique email. Phone is not unique because families share phones. Stores the accepted policy version. |
| `sessions` | One per signed-in device. Expired sessions are removed automatically. |
| `authTokens` | Hashes of single-use email links. Removed automatically on expiry. |
| `organizations` | One pending application per representative, enforced by an index |
| `auditLogs` | Append-only in the application. Written in the same transaction as the change it describes. |

Organization status: `pending → verified ⇄ suspended`, or `pending → rejected → (corrected) → pending`.

`sanitizeFilter` is on, so operators in filters are treated as plain values. Wrap our own in `mongoose.trusted()`.

## Known gaps

- Organizations cannot upload supporting documents yet. This needs the storage service planned for Phase 2.
- Two-factor authentication for privileged accounts is not built.
- Rate-limit counters are in memory: use one API instance, or add a shared store first.
- Only email can be verified, not mobile numbers, until an SMS gateway is chosen.
- Municipality is free text. An official list is needed before municipality-level statistics.
- Privacy policy and terms are drafts and need legal review. Nepali texts need a native review.
