# Medical tourism: database upgrade and rollback

Rehearsed on 28/12/2026 on a copy of the development database (240 users, 118 payments, 16 appointments). Not rehearsed on production data. Try it on a copy of production first.

## Upgrade

1. Back up the database: `pg_dump "$DATABASE_URL" -Fc -f before-tourism.dump`. Back up the file storage too.
2. Run `pnpm --filter @docbook/database migrate`, then deploy the app and the workers.
3. Leave medical tourism off until the readiness list in the admin area is clear.

The upgrade only adds: 18 tables, two role names, one payment purpose and one empty column on `payment`. In the rehearsal it took about a second and changed no existing row. On a big `payment` table the new index can hold up writes for a moment, so choose a quiet hour.

## If something goes wrong

Use the first step that solves it.

1. **Turn the switch off** (Admin → Settings). Nothing is lost. Trips are hidden, and late payments and refunds still work. This is the right answer in nearly every case.
2. **Go back to an older app** and leave the database as it is. Check these first, because an older app stops with an error on user or payment pages when it meets a value it does not know:

   | In the database | Oldest app that works |
   |---|---|
   | A coordination fee payment | web 0.15.93 |
   | A user with the travel partner role | web 0.15.91 |
   | A user with the coordinator role | web 0.15.87 |
   | None of these | any earlier version |

   ```sql
   SELECT count(*) FROM payment WHERE purpose = 'COORDINATION_FEE';
   SELECT role, count(*) FROM user_role WHERE role::text LIKE 'TOURISM%' GROUP BY role;
   ```

   Roles can be taken away in the admin area. Fee payments must stay.
3. **Take the tables out** with `docs/sql/tourism-rollback.sql`. This deletes all trips, consents, partners and trip plans for good, so make a new backup first. Turn the switch off, stop the app and the workers, run the script, then deploy an app from before medical tourism. The script does everything or nothing, and refuses if a coordination fee was ever charged. Files uploaded by partners stay in file storage and have to be deleted there.

Do not restore the whole backup to undo this: every booking and payment made since then would be lost.

## What the rehearsal showed

- After the rollback script, the schema matched a clean database without medical tourism, apart from the two role names, which stay unused. No other table lost or changed a row; only the `tourism.*` settings went.
- Upgrading again gave the same schema as the live one, with no change to other data.
- The rollback script refused when a fee payment existed, and changed nothing.
- The database code from before medical tourism read users, payments and appointments in the upgraded database. It failed once a coordinator role or a fee payment existed, as in the table above.
