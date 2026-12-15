# Auth Spike — Auth.js vs Better Auth

**Date:** 2026-12-15  
**Decision:** Better Auth (see `DECISIONS.md` D-001)

## Criteria

| Criterion | Weight | Auth.js | Better Auth |
| --- | --- | --- | --- |
| Next.js 16 App Router | High | Works (v5 still beta) | First-class |
| Expo / React Native sessions | Critical | DIY / community | Official `@better-auth/expo` + SecureStore |
| Email/password + verification | High | Credentials DIY | Built-in |
| Prisma adapter | High | Yes | Yes (`@better-auth/prisma-adapter`; Prisma **7** pin) |
| Multi-role SaaS plugins | Medium | Custom | Org/admin plugins available |
| Maintenance trajectory | High | Maintenance mode under Better Auth team | Active product |

## Conclusion

For a greenfield web + Expo product with password/OTP and multi-role accounts, **Better Auth** reduces custom session plumbing on mobile and aligns with current maintainer direction. Auth.js remains fine for existing OAuth-only apps; it is not the better fit here.

## Phase 2 implications

- Mount Better Auth handler under `/api/auth/[...all]` (or agreed path)
- Generate Better Auth Prisma models into `packages/database`
- Keep domain RBAC (`user_roles`, ownership checks) in `packages/business-logic` — do not rely on client-sent roles
- Expo client uses `better-auth/react` + `expoClient` plugin; scheme `docbook`
