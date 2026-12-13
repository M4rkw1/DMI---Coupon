# Optional player accounts

Players can enter as guests or sign in using an email link. Supabase stores and
refreshes the session in the same browser, so a new link is not needed for each
coupon. Signing out, clearing browser data, changing browser/device, or server
session policies can require another link. A home-screen app and Safari may use
separate storage; verify both on an iPhone before announcing availability.

Verified players set a name and optional department once. Subsequent submissions
read that identity from the server, ignoring name/department supplied by the
client. Only Admin → Player Accounts can update it. Corrections affect future
entries, not historic records. Guests can still type names freely; this feature
does not reserve names or prevent guest impersonation. No existing entries are
automatically claimed or linked to accounts.

## One-time setup before enabling

1. Run `migrations/20261112_player_profiles.sql` in the existing Supabase project's
   SQL editor. It adds a private profile table with RLS and removes all anon and
   authenticated direct access. The service role is only used by server routes.
2. Enable Supabase Email authentication and new email signups. Keep email
   verification enabled. Configure a production SMTP provider; Supabase's default
   test mail service may not deliver to ordinary players. Keep rate limits enabled.
3. Set the Supabase Site URL to the live app origin and allow the exact callback
   URL `https://dmi-coupon.vercel.app/account`. Add each trusted preview callback
   separately when testing. Keep the default magic-link email template pointing
   to Supabase's confirmation URL.
4. Vercel must have `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   and the existing server-only `SUPABASE_SERVICE_ROLE_KEY`/`SUPABASE_SERVICE_KEY`.
   Never put the service-role key in a NEXT_PUBLIC variable.
5. After testing the migration and email delivery, set
   `NEXT_PUBLIC_PLAYER_ACCOUNTS_ENABLED=true` and rebuild. Leaving it unset hides
   sign-in and keeps guest entry working while setup is pending.
6. Test with two separate player accounts: initial verified login, saved details,
   reload/reopen, weekly coupon change, sign-out, invalid/expired link, admin name
   correction, and submitting with a deliberately altered name. Confirm the
   server still records the saved identity. Do not submit test predictions to a
   live prize coupon; use an isolated test coupon/database.

## Verification performed in this change

Automated checks cover guest compatibility, verified identity override,
invalid/unverified sessions, missing profiles, create-once identity, player/guest
PATCH rejection, administrator updates and no-store responses. The production
build passes. Real email delivery and live database migration require the setup
above; those have not been performed by the implementation checks.

The public state API never returns the profile table or email addresses. Tokens
are sent only in Authorization headers and are verified with Supabase getUser.
Profile names/departments are not stored in mutable auth user metadata.

## WhatsApp identification

New account profiles require a WhatsApp phone number including country code.
Numbers are normalised to international +digits format (8–15 digits); this checks
format only, not ownership or WhatsApp membership. The player and authenticated
admins can view the number. Only admins may change it after initial setup.
Numbers stay in the private profile table and are never copied to public entries,
leaderboards, archive snapshots or share images. Guest entry remains unchanged.
No WhatsApp messages are sent and no group membership is automated.

Run `migrations/20261112_player_profile_phone.sql` after the base profile migration
before deploying this update. Legacy profiles have a null phone until an admin
adds it; the account view directs those players to the admin.

Rollout status, 12 November 2026: base profile migration applied and privacy
permissions verified (RLS true, anon read false, authenticated update false).
Production Site URL and exact /account callback are saved. The phone migration
is also applied. iCloud SMTP settings have been saved by the owner. Preview
accounts are enabled for delivery and sign-in checks; production login remains
disabled until these checks pass.

## Admin annual league enrolment

In Admin → Player Accounts, load the profiles and tick “$100 annual payment received — enrol in the 2027 league”, then choose “Confirm payment & enrol”. This records a payment already received; it does not collect money. Players cannot enrol themselves.

The server reads the saved account name and department and links the annual member to its private user ID. If a member already exists, explicitly select that membership to retain its ID and finalised points. No automatic name matching or retrospective points are added. Weekly entries still require verification in Annual League. Payment corrections remain available in either admin section; use Reload if another session changes the league.

No database migration or new environment variable is needed. Account IDs and department stay out of public league responses, and phone numbers are not copied into league records.

Validation: 41 Node tests pass, production build passes, and the checkbox/status transition was checked in a local sample view without modifying real membership/payment records.

## Automatic annual entries and points

From this release onward, signed-in entries are saved with a separate private account link. Apply `migrations/20261113_annual_entry_links.sql` before deploying. Its service-only RPC commits the entry and link in one transaction. Guest entries use the existing submission path. Older entries have no trustworthy account link and are not inferred from names.

For published coupons assigned to calendar year 2027 and weeks 1–52, paid members' first signed-in entry is selected automatically (created_at, then entry ID). One entry counts per member each week. Eligibility is frozen at initial finalisation, so later enrolment/payment does not backfill points. All coupon entries determine winner/runner-up levels, including guests and additional entries, matching existing league scoring: +1 participation, +5 highest score, +2 next distinct score.

Reconciliation runs after submissions, result syncs, admin result/entry changes, before archiving, and when loading the annual league. Incomplete fixtures stay in draft. Once all are finished/void, points are stored. Changed results update automatic weeks, with revision checks and retries protecting concurrent admin edits. Failed updates retry on the next league load or event. This does not introduce a separate score-fetching schedule: the existing live-score sync still supplies match results.

Live/archive copies with the same fixture IDs count once; private links survive archiving. Multiple distinct coupons assigned to one calendar week require an admin to choose the source. Existing manual weeks are preserved. Reopening or saving a draft makes that week manual, preventing automation from undoing corrections; finish that week with the existing Finalise action. Guest/legacy entries can still be verified manually.

Validation: 50 Node tests and production build pass, including first-entry selection, completion/void rules, late payment eligibility, archive deduplication, result corrections, manual override, idempotence across JSON key ordering, and concurrent admin writes. Database submission/privacy checked inside a rolled-back transaction with no persisted test entry.

## Home-screen sign-in and podium update (17 November 2026)

The account screen now offers an email code, verified in the same Supabase client as the home-screen app. This avoids requiring email links to reopen an installed app or share Safari storage. The pending email (never the code) is retained in sessionStorage for reloads, with an “I already have a code” path if the app was restarted. Code failures stay on the form and resends have a 60-second UI cooldown; Supabase still enforces its server limits. Existing session persistence/refresh is unchanged.

Both Supabase Magic link/OTP and Confirm sign up email templates use `emails/player-sign-in.html`, with subject “Your Rig Coupon sign-in code”. The legacy confirmation link remains for older clients; users should use either the code or link, not both. No auth protection, credential or session-policy changes were made. A home-screen bookmark created without web-app mode must be re-added with “Open as Web App”; the website cannot convert an existing icon remotely.

Confirmed scoring: keep 1 participation point and award 5 / 3 / 2 for the top three distinct score levels. Every tie gets the full award, yielding totals of 6 / 4 / 3 / 1. New score records include their finishing place, and both admin/public tables count thirds. Existing legacy manually finalised scores retain their stored award; automatic weeks recalculate through the existing reconciliation.

Validation: 56 Node tests pass (including tied podium totals, same-client code verification, failed/expired code handling), production build passes. Physical iPhone standalone session verification must be done on the player's device; the desktop browser cannot prove iOS app-launch behaviour.

## Closing the live coupon

Close Live Coupon now requires the expected live coupon ID and finished/void fixtures, saves the completed snapshot in Historic Winners, then deletes the live coupon row and its cascading fixtures/entries/settings. It does not update or activate other coupons. Archive failure prevents deletion. An archived deleted coupon can be explicitly restored as a draft, including its settings.

When there is no live coupon, public state has no live/entry coupon and direct entry submissions are rejected. The latest draft is never used as a fallback. New coupons are drafts by default; activate the intended coupon explicitly to resume. The implementation does not close any real coupon during deployment.

## Player account repair and historical register — 12 December 2026

Source-level findings (production configuration was not inspected in this change):

- Authentication used email codes only. There was no password signup, login or
  recovery interface. An authenticated session did not imply a saved profile;
  the separate required profile setup explains the empty locked coupon fields.
- Every Supabase auth event cleared the profile and toggled loading. Token refresh
  or focus events could briefly remove identity and reload a coupon draft.
- `player_profiles.user_id` was the primary key with cascading auth deletion.
  Admins could not create a player without an auth user. Historical guest entries
  had no trustworthy identity links and must never be matched by name alone.

Changes:

- Password signup/login/recovery now coexist with email-code registration/sign-in.
  Verify email, then save player details or claim an existing player. Password
  recovery listens for `PASSWORD_RECOVERY` and calls Supabase `updateUser`.
  Passwords are never stored by the application. Supabase retains its configured
  email verification, password policy, rate limits and browser session storage.
- Profile loading now survives token refresh, ignores responses for a signed-out
  or switched account, offers retry after errors, and times out after 12 seconds.
  Coupon drafts reload only when the coupon/account key changes. Name and department
  remain sourced from the saved profile; signed-in submissions still verify the
  token on the server and ignore client-supplied identity.
- Profiles have permanent UUIDs and optional unique auth-user links. Auth deletion
  detaches credentials while preserving identity and historical links. Existing
  profile IDs are generated, and existing entry/membership links are backfilled.
- Admin → Player Accounts → Historical player register lists retained and archived
  entries. Select one entry, choose an existing identity or create a separate one,
  and explicitly confirm manual duplicate review. Nothing merges by name. Entry
  IDs prevent importing live/archive copies twice. Existing coupon JSON, predictions,
  payments and scores are not rewritten.
- Admins can register an unclaimed player in Champions League, unpaid or with an
  explicitly confirmed payment. Select an existing membership to preserve its ID
  and points. Same-name new memberships require explicit distinct-person review.
  Existing scoring and frozen eligibility rules continue to apply.
- A claim invitation is bound to the player's real email, uses 32 random bytes,
  stores only a SHA-256 hash, expires after 48 hours and is consumed transactionally.
  The player must independently authenticate and verify that email. Replacing an
  invitation invalidates the earlier code. Admins deliver the displayed code
  privately; the app does not send invitations or invent emails/passwords.
  Already-claimed profiles or accounts with a different profile fail closed.
  For a player who already has an account profile, link historical entries directly
  to that profile in the register instead of creating another identity.
- Home includes “Sign Up for Champions League”, aligned at the far right of the
  predictions row and stacked on small screens. Registration still respects the
  existing release gate; the button does not publish the competition.

### Migration and release requirements

Do not deploy this code before the migration. Back up the database and first apply
`migrations/20261212_player_register.sql` to a staging copy. It is a one-time,
transactional migration (not intended to be rerun). Prerequisites are the existing
base profile, phone, annual league and entry-link migrations. The migration changes
profile keys/FKs, adds private claims, backfills identity links and replaces the
entry RPC while retaining its existing signature. Tables have RLS enabled and no
anon/authenticated direct access; the three RPCs are service-role-only and use
security invoker. Admin routes use existing signed admin cookies/password checks;
player routes verify Supabase users and confirmed email. No service key goes to
browser code. Confirm these grants on the deployed database: repository SQL does
not prove the current production RLS configuration. The original coupon schema
also does not declare RLS for its older tables; audit those existing grants in
staging before release rather than assuming production matches this file.

Keep `NEXT_PUBLIC_PLAYER_ACCOUNTS_ENABLED=true`, the public Supabase URL/anon key,
server-only service key and `ADMIN_PASS` configured. Supabase Email authentication,
new signups, verified-email delivery and the exact trusted `/account` redirect
must work. Configure the password-recovery email template to retain Supabase's
recovery confirmation link. Existing OTP templates must retain their numeric code.
See https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail.

Run `node --test tests/*.test.mjs tests/*.test.cjs`, `npm run build`, and execute
`tests/player-register.sql` in staging. That SQL test rolls back its fixtures and
checks duplicate imports, wrong-email/expired/replayed claims, immutable history,
profile hydration in submissions, credential deletion and access grants. Do not
use live prize coupons for tests. Also test two real staging inboxes: signup,
verification, password login, code login, logout/re-login, refresh/reopen, recovery,
profile save/claim and coupon autofill. Check the installed iPhone app separately.

Validation here: 89 automated Node tests passed, including simulated auth session
restoration/refresh/logout/re-login, stale responses, password SDK calls, profile
hydration, admin authorization, invitation hashing, explicit duplicate resolution,
legacy membership preservation and all existing scoring tests. Production build
passed. Desktop and 390px mobile Home button alignment and navigation were checked
in the isolated sample-data browser preview. Its league API is deliberately blocked,
so that visual check verifies navigation, not a real league registration.

Not performed: executing the migration/staging SQL tests, live email delivery,
real Supabase end-to-end account flows, or physical iPhone persistence. There is no
local PostgreSQL/staging connection configured; downloading temporary database
verification tooling timed out. No production records, auth settings or deployment
were changed. Retain the migrated schema if rolling the app back: new unclaimed
profiles must be exported/reconciled before any destructive schema downgrade.

### Deployment verification — 13 December 2026

The migration was subsequently validated against the connected Supabase database
inside a rolled-back transaction, then committed with the same preservation checks.
All four existing profiles and both private entry links were retained; coupon
entries, archive snapshots and league week/scoring JSON were unchanged by migration.
The new claims table and RPC permissions were verified private. Recovery copies of
profiles, entry links, league records and the previous submission RPC are retained
in the restricted `rig_account_backup_20261212` schema (anon access denied).
Vercel built release commit `13d24cd` successfully in Preview; the deployed preview
account screen exposes password sign-in, registration, recovery and email-code access.
The earlier staging SQL fixture suite and real inbox/device tests remain unperformed.

### Coupon autofill and Table navigation follow-up

A player-profile request carrying a bearer token now takes precedence over an
admin session cookie. Previously, a browser signed in as both admin and player
received the admin list response (`profiles`) instead of its own `profile`, leaving
Coupon identity fields empty. Invalid bearer tokens still fail closed; intentional
admin PATCH operations retain their authorization. Unexpected profile responses
now display an error rather than masquerading as unfinished profile setup.

Champions League is displayed below Match scores at the bottom of Table. Main
navigation has Home, Coupon, Table and History only. Existing Champions League
links and the Home signup button open Table and scroll to the league section.
Validation: 93 Node tests and production build passed; no database migration needed.

### Table section removal

Removed the Champions League section from Table at the owner’s request. Home signup and existing Champions League links now open My account, where annual signup remains available. Competition records are unchanged. All 93 automated tests and the production build passed; live sign-out/re-login verification awaits player sign-in in the test browser.

### History placement

The Champions League weekly points table now appears at the very top of History, above the season standings and historic coupon winners. Home signup still opens My account. No database or scoring changes.
