# Plan S: get ready for real patients

Status: Phases 1 to 3 are built (web 0.22.1). Phases 4 and 5 wait for a go-ahead.

1. **Safe deploys.** Daily backups, one before every update, a weekly test restore, restore and roll back scripts, Admin → Backups. See `docs/BACKUPS.md`.
2. **Know when something breaks.** An errors page in Admin; an email or WhatsApp when errors rise, payments fail or background jobs stop.
3. **Protect the main paths.** Browser tests for sign-up, booking, payment, video visit, prescription and lab booking, run with one command before a deploy. No GitHub Actions. See "Test the main paths before a deploy" in `docs/DEPLOYMENT.md`.
4. **Doctor app.** Patient page with the activity card, pre-visit summary, certificates, second opinions.
5. **Store launch.** App build, a test on real phones, screenshots, listing texts and health forms. Needs the owner's go-ahead for the build and the store accounts.
