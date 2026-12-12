# RIG Coupon — Vercel + Supabase build

This is the first real hosted version: public entry page, Old School print page, leaderboard, admin settings, dynamic fixtures, TSV import, payment tracking, released entries, and PNG downloads.

## 1) Supabase setup
1. Create a Supabase project.
2. Open SQL Editor.
3. Run `supabase_schema.sql`.
4. Copy your Project URL, anon public key, and Service Role key.

## 2) Vercel setup
Add these Environment Variables in Vercel:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_PASS` e.g. `DMI2026`
- `API_FOOTBALL_KEY` optional, only needed for API-Football live score sync

## 3) Local test
```bash
npm install
npm run dev
```

Create `.env.local`:
```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_public_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
ADMIN_PASS=DMI2026
```

Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only. Do not expose it with a
`NEXT_PUBLIC_` prefix.

## 4) Deploy
Upload/import this folder into Vercel, or push it to GitHub and import the repo.

## Notes
- QR codes are currently image URLs, so upload the QR images somewhere public first, or use Supabase Storage later.
- Manual score entry remains the fallback for all fixtures.
- Live score sync uses API-Football when `API_FOOTBALL_KEY` is set and fixtures have an API fixture ID.
- Fixture import supports `Home TAB Away TAB Kick-off TAB API Fixture ID`. The final API ID column is optional.

## Fixture image export
In Admin, preview the TSV fixtures, then open **Share Images → Export Fixtures Image**. Choose **Full fixtures** or a dated **Day 1 / Day 2 / …** option and press **Download Fixtures PNG**. The image uses the current preview, including badges and removed rows, without saving or replacing fixtures. Dates and kick-off times use Europe/London; undated fixtures have a separate TBC option. Missing or failed badge images use team initials.

## Mobile player app

The normal `/` route now adapts to phones, tablets and desktop. Players get Home,
Coupon, Table and History navigation. The More menu contains Print coupon, Add to
home screen and Admin. Existing scoring, releases, archives and admin APIs are unchanged.

Unsubmitted drafts are stored per coupon week in this browser's local storage.
A draft is **not an entry**; players must submit while entries are open. A successful
submission clears the draft. This is not account-based or cross-device storage.
History displays the existing public archived coupons; this repository does not yet
contain the email-login and personal-history implementation mentioned in the shared chat.

### Installation and offline behaviour

Deploy over HTTPS. The manifest provides a standalone home-screen app and PNG icons.
On iOS, open the site in Safari and choose Share → Add to Home Screen. Supported
Android browsers offer installation through their menu or the app's More menu.
The service worker is registered only in production, so test with `npm run build`
then `npm run start`. It caches only `/offline.html`; API responses, player entries,
admin pages and scores are never stored in its cache. An internet connection is
required to submit predictions or refresh results.

### Validation

- Production build: `npm run build`.
- Service-worker cache boundary: `node --test tests/service-worker.test.cjs`.
- Check phone widths of 320 and 390 pixels, tablet width of 820 pixels, and desktop.
- Check navigation, draft reload (including 0–0), submission failure/success, history,
  and the Print/Admin menu. Use an isolated fake API for submission checks.
- A real deployment still needs the existing Supabase environment variables above.
  No database migration is required for this interface update.

## Admin sections
Admin controls are grouped into Coupon Setup, Fixtures, Results, Entries & Payments, Share Images, and History. The coupon-week selector stays visible above the tabs. Switching sections keeps drafts and fixture previews in memory; saving and autosave behave as before. Use Left/Right arrows, Home, or End on the tab bar for keyboard navigation.

## 2027 Annual League (private until released)

Run `add_annual_league.sql` once in the Supabase SQL Editor before deploying this
change. It creates an empty 2027 season with public release OFF, enables row-level
security and restricts direct table access to the server service role. There are
no sample members in production. Existing coupon tables are not modified.

Admin → Annual League supports registration, recording the $120 annual payment,
linking one submitted coupon entry per member per calendar week, finalising
points, reopening corrections and viewing an activity log. Set each coupon's
calendar year to 2027 and calendar week to 1–52 in Coupon Setup. Both retained
coupons and archive snapshots can be selected. Finish or void every fixture
before finalising. Participation earns +1; the highest coupon score earns +5 and
the next distinct score +2, including shared ties. Placings are determined from
all weekly entries, so unpaid/non-member winners do not pass bonuses down.
Only verified members paid at finalisation get annual points. Drafts award none.
Reopening removes that week's scores; finalising again replaces them once.
Concurrent writes are guarded by a revision check; reload if another admin saves.

Public History fetches a separate, uncached endpoint. While private it returns
only `{released:false}`. After the admin's two-step Release action it returns
standings, pot and progress only; payment and verification records and activity
logs remain private. Hiding it again removes it on the next History load.
The league is independent of the normal weekly coupon fees and payment flags.

Agree membership cutoff, annual prize tie-breaks and cancelled-week rules before
release. Registration currently remains open throughout the season, without
retroactive points. The annual pot assumes all marked payments are $120 USD;
no payments are processed. The current shared admin login identifies changes
as admin activity, not individual administrators.

Validate with `node --test tests/*.test.mjs tests/*.test.cjs` and `npm run build`.
A local isolated UI harness is in `../work/annual-preview-server.cjs`; its sample
records never reach Supabase and its writes are disabled.

## Admin sessions
Successful admin sign-in sets a signed, HttpOnly, SameSite=Strict cookie for 30 days
(Secure in production). Reopening the same browser restores admin access. Lock Admin
clears the cookie; changing ADMIN_PASS invalidates existing sessions. The password is
not saved in browser storage. Clearing cookies or using another browser requires a
new sign-in. Existing password-header API clients remain supported.

## Self-registration and Champions League weekly table

Annual League release now controls self-registration and the Champions League navigation tab
as well as public standings. An explicit selfServiceReleased flag defaults off, including for
existing seasons, so older release settings cannot publish the new feature. It remains off until the admin's two-step release action. Direct
registration requests are rejected while hidden. On release, players sign in, save My account
and join for $120. The server reads their verified account/profile, creates one unpaid membership,
and ignores client-supplied identity or payment flags. Repeated join requests are idempotent;
concurrent joins use the existing season revision check. Existing unlinked same-name memberships
need an explicit admin account link to preserve the old membership and points.

The admin confirms annual payments in Annual League → Members & payments. Existing account-linked
entry and score reconciliation runs after submission, result/live-score updates and league reads;
confirmed payments also trigger reconciliation. Each coupon must be assigned to the appropriate
2027 calendar week. Guest entries, manually paused weeks and ambiguous duplicate coupons remain
exceptions requiring admin attention. New payments do not award already-finalised past weeks.
Player sign-in requires the existing NEXT_PUBLIC_PLAYER_ACCOUNTS_ENABLED=true setting and account
migrations, including migrations/20261113_annual_entry_links.sql. No new database migration is
required for self-registration or the weekly table.

Champions League → Weekly points shows Weeks 1–52 per player, with a season total, 0 for no
qualifying entry in a finalised week and a dash for weeks awaiting results. The same table is
available privately in Admin → Annual League → Champions League · Weekly table. The public
projection strips account IDs, departments, private payment records and audit history. The
existing +1 entry and +5/+3/+2 podium scoring remains unchanged by this feature.

Membership is $120, using the shared annualConfig.mjs fee. Weekly points require both paid annual membership and a paid weekly entry. The latter uses the existing coupon payment record; unpaid entries remain linked but receive no league points. Correcting a weekly payment triggers the existing automatic reconciliation.

## December 2026 player account repair

Before deploying, apply the one-time `migrations/20261212_player_register.sql`
migration in staging and validate the claim/identity flows. See
[account repair findings, rollout and test limits](docs/player-accounts.md#player-account-repair-and-historical-register--12-december-2026).
This adds password access/recovery alongside email codes, stable profile hydration,
a private historical player register with verified-email claims, Champions League
registration without a prior auth account, and a Home signup button. Production
migration, email delivery and deployment have not been performed by this change.
