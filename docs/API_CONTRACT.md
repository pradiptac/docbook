# API Contract

**Status:** Planned. Versioned REST under `/api/v1`.  
**Validation:** Zod at boundaries. **Docs:** OpenAPI generated from schemas/handlers.

## Conventions

- Consistent error envelope with machine-readable `code`
- Pagination + filtering on list endpoints
- Auth via session/token from chosen provider; never trust role claims from body
- Idempotency keys on booking create and payment/webhook processing

## Groups (logical)

### Auth

`POST /auth/register` · `POST /auth/login` · `POST /auth/logout` · `POST /auth/verify-otp` · `GET /me`

Exact paths may follow the chosen auth library; these remain the product surface.

### Doctors / Clinics / Associations / Availability / Appointments / Subscriptions

See blueprint §11. Highlights:

- Holds: `POST /appointments/holds` then confirm `POST /appointments`
- Entitlements: `GET /subscriptions/entitlements`
- Checkout: `POST /subscriptions/checkout`
- Razorpay webhook: `POST /payments/razorpay/webhook` (signature-verified)

### Entitlement errors

```json
{
  "code": "PLAN_LIMIT_REACHED",
  "message": "Your current plan limit has been reached.",
  "feature": "max_branches",
  "current": 1,
  "limit": 1,
  "upgradeUrl": "/clinic/subscription/plans"
}
```

## OpenAPI

Produce OpenAPI in Phase 2+ once auth and first resources exist; keep it in sync with Zod schemas in `packages/validation`.
