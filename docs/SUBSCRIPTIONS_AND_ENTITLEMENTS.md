# Subscriptions and Entitlements

**Status:** Phase 6 implemented (config-driven service + placeholder Free seeds). Critical product module.

## Rules

1. Approved doctor → Free **doctor** plan automatically.
2. Approved clinic → separate Free **clinic** plan automatically.
3. Doctor and clinic subscriptions are independent.
4. Plans/features/limits are DB-configurable by Super Admin — no plan-name checks in code.
5. Backend `SubscriptionEntitlementService` is mandatory for protected operations.
6. Downgrade: preserve data; block new over-limit creates; never auto-delete resources.
7. Paid activation only after verified webhook/payment confirmation — never from browser redirect alone.

## Service API

- `getCurrentSubscription(owner)`
- `getEffectivePlan(owner)`
- `getEntitlements(owner)`
- `hasFeature` / `getLimit` / `canUse` / `canConsume`
- `recordUsage` / `getUsage`

## Feature keys (stable)

Doctor-oriented: `public_profile`, `online_booking`, `max_locations`, `max_clinic_associations`, `max_monthly_bookings`, `advanced_analytics`, `data_export`, `priority_support`, `sms_reminders`, …

Clinic-oriented: `max_branches`, `max_doctors`, `max_staff`, `custom_branding`, …

## Usage metering

`UsageCounter` + `UsageEvent` with atomic upserts/transactions.  
**Initial booking usage rule (proposed):** count successfully created **confirmed** bookings; do not count expired holds or failed payments. Confirm with product owner before locking.

## Shared doctor/clinic workflows

- Personal practice location → doctor plan  
- Clinic branch / staff seat / clinic analytics → clinic plan  
- **Clinic appointment quota owner:** default proposal = clinic subscription (open decision — see `DECISIONS.md`)

## Numeric Free limits

Blueprint requires product-owner approval before seeding concrete Free/Basic limits. **Interim:** `doctor_free` / `clinic_free` seeded with `isPlaceholder=true` provisional caps for engineering. Services never hard-code commercial numbers — they read `plan_feature` rows. D-003 remains open until product owner approves final values.
