# Plan S: get ready for real patients

Status: Phases 1 to 4 are built (web 0.23.0, mobile 0.35.0). Phase 5 is prepared (web 0.24.0, mobile 0.36.0): test build, policy pages, listing texts. The phone test and the store accounts are for the owner; see `docs/STORE_LAUNCH.md`.

1. **Safe deploys.** Daily backups, one before every update, a weekly test restore, restore and roll back scripts, Admin → Backups. See `docs/BACKUPS.md`.
2. **Know when something breaks.** An errors page in Admin; an email or WhatsApp when errors rise, payments fail or background jobs stop.
3. **Protect the main paths.** Browser tests for sign-up, booking, payment, video visit, prescription and lab booking, run with one command before a deploy. No GitHub Actions. See "Test the main paths before a deploy" in `docs/DEPLOYMENT.md`.
4. **Doctor app.** Patient page with the activity card, pre-visit summary, certificates, second opinions. The consultation itself, child growth and pregnancy still open as web pages inside the app.
5. **Store launch.** App build, a test on real phones, screenshots, listing texts and health forms. Needs the owner's go-ahead for the build and the store accounts.
