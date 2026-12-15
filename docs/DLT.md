# India DLT SMS registration

**Status:** Later-release track 5 — in-app workflow + console provider (D-021); operator POST when `DLT_ENTITY_ID`+`DLT_API_KEY` set (D-029, D-036).  
**Not yet:** live TRAI / telecom operator DLT portal APIs.

## Model

SMS rows in `notification_template` (`channel=SMS`) carry:

| Field | Meaning |
| --- | --- |
| `dltHeader` | Sender ID (3–6 alphanumeric) |
| `dltTemplateId` | Operator template id after approval |
| `dltStatus` | `NOT_REQUIRED` / `DRAFT` / `SUBMITTED` / `APPROVED` / `REJECTED` |

## Workflow

1. Super Admin drafts SMS + header at `/admin/dlt`
2. `PUT /api/v1/admin/dlt/templates` saves `DRAFT`
3. `POST …` submits via `DltProvider` (console auto-approves; `DLT_PROVIDER=manual` leaves `SUBMITTED`)
4. Audited as `dlt.draft_saved` / `dlt.template_submitted`

## Production next step

Implement an operator-specific `DltProvider` (Vi/Airtel/Jio DLT APIs) behind the same interface once entity + principal credentials exist.
