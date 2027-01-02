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

## Site alerts

The website and the workers both check the site every 2 minutes (from 10 minutes after they start), so each one notices when the other has stopped. Super Admins are told when:

| Problem | When |
|---|---|
| Errors rise | At least 10 in an hour, and 3 times more than a usual hour |
| Payments fail | At least 5 in an hour, and more than went through |
| Payment messages fail | 3 messages from the payment provider could not be handled in an hour |
| A part stops | No sign of life from the website or the minute jobs for 10 minutes, or from the reminders for 45 |
| The database is down | The website cannot reach it for 3 checks (email only) |

One message per problem, again after a day if it goes on. Limits, email addresses and WhatsApp are in Settings > Alerts; WhatsApp needs the `docbook_site_alert` template approved. If the whole server is off, nothing on it can send a message: use an outside uptime checker on `/api/v1/health` for that.

Errors are in Admin > Errors and alerts. Use `reportError(db, { source, place, error })` where code catches an error that someone should know about.

## Package layout

- `@docbook/queue` — connection + producers (safe to import from business-logic)
- `@docbook/workers` — BullMQ workers process

## Super Admin

- UI: `/admin/jobs`
- APIs: `GET /api/v1/admin/jobs`, `GET /api/v1/admin/jobs/:queue?state=`, `POST …/:queue` (`action: clean`), `POST …/:queue/:jobId/retry`
