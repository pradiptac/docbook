# Workers (BullMQ)

**Status:** Hold expiry + email retries + outbound webhook delivery (D-044).

## Queues

| Queue | Jobs | Behavior |
| --- | --- | --- |
| `hold-expiry` | `sweep` (every 60s), `expire-one` (delayed after hold create) | Marks stale `HELD` rows `EXPIRED` via `expireStaleHolds` / targeted update |
| `email-retry` | `email-retry` | Re-runs appointment confirm/cancel email; BullMQ exponential backoff (5 attempts) |
| `webhook-delivery` | `webhook-delivery` | POSTs signed partner webhooks; 5 attempts, exponential backoff; updates `webhook_delivery` |

Without `REDIS_URL`, hold/email producers **no-op**. Soft expire on appointment read/write paths still runs. Email failures are audited only (no queue). Outbound webhooks fall back to **inline** delivery when Redis is unset.

## Local

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
# postgres + redis

# .env
REDIS_URL=redis://localhost:6379

pnpm install
pnpm workers:dev
```

## Production Compose

```bash
docker compose -f infrastructure/docker/docker-compose.yml --profile prod up -d --build
# starts postgres, redis, web, workers, nginx
```

## Failed-job alerts

The worker checks queue failure counts every 5 minutes and emails every
Super Admin (or `JOB_ALERT_EMAILS`, comma-separated) when at least
`JOB_ALERT_MIN_NEW_FAILURES` (default 5) new jobs have failed since the last
alert, at most once per `JOB_ALERT_COOLDOWN_MS` (default 1 hour). Clearing or
retrying failed jobs resets the baseline. Email goes through the platform
email provider (`RESEND_API_KEY`; console otherwise). Set
`JOB_ALERT_INTERVAL_MS=0` to turn alerts off.

## Package layout

- `@docbook/queue` — connection + producers (safe to import from business-logic)
- `@docbook/workers` — BullMQ workers process

## Super Admin

- UI: `/admin/jobs`
- APIs: `GET /api/v1/admin/jobs`, `GET /api/v1/admin/jobs/:queue?state=`, `POST …/:queue` (`action: clean`), `POST …/:queue/:jobId/retry`
