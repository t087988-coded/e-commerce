# Budget Tracker

Track where your money goes (expenses, income, a monthly budget, and receipt photos and videos) on the web and on iOS and Android. Amounts are in Kuwaiti dinar (KWD). Data lives in Supabase.

## Layout

This is an npm workspaces monorepo. Both apps share one core package, so business logic is written once.

```
apps/
  web/        Next.js 16 (App Router, Tailwind) — deployed to Vercel
  mobile/     Expo SDK 58 (Expo Router, React Native) — iOS, Android, web
packages/
  core/       @budget/core — shared by both apps
supabase/     migrations and the suggest-category edge function
```

### `@budget/core`

| Folder    | What it holds | Depends on |
| --------- | ------------- | ---------- |
| `domain/` | Types, categories, date and money helpers, validation, and selectors (pure functions for monthly summaries, filtering, grouping and budget status). Unit tested. | nothing |
| `api/`    | Supabase client setup (`configureBackend`), row mappers, and the repository that holds every network call. | supabase-js |
| `store/`  | One app store (`useAppState`, `useAppSelector`) and optimistic actions that update the screen first and roll back if Supabase refuses. | api, domain |
| `hooks/`  | View-model hooks the UIs render: `useMonthNavigation`, `useMonthData`, `useExpenseFilters`, `useUndoableDelete`, `useExpenseForm`, `useIncomeForm`, `useAuthForm`, `useBudgetEditor`, `useAdminUsers`, `useExpenseMedia`. | store |

Each app does only two things: it creates a Supabase client for its platform and passes it to `configureBackend` (see `apps/web/lib/backend.ts` and `apps/mobile/src/lib/backend.ts`), and it renders. Platform differences stay at the edges. For example, files are passed to the core as a `MediaFile` (`fromWebFile` on the web, `pickMedia` on mobile).

### UI components

Each app has its own primitives with the same names and props where possible:

- `apps/web/components/ui/` has `Button`, `Card`/`Panel`/`StatCard`, `TextField`/`SelectField`, `SegmentedControl`, `Banner`, `Toast`, `Modal`, `ProgressBar`, `EmptyState` and icons (Tailwind).
- `apps/mobile/src/components/ui/` has `Button`, `Card`/`Panel`/`StatCard`, `TextField`/`ChipSelect`/`DateField`, `SegmentedControl`, `Banner`, `Toast`, `Sheet`, `ProgressBar` and `EmptyState` (StyleSheet plus the tokens in `src/theme.ts`).

Feature components (`tracker/`, `expenses/`, `income/`, `auth/`, `admin/`) are built only from these primitives.

### Responsive design

- **Web:** mobile-first Tailwind. The summary cards show 2 columns on phones and 4 on desktops. The form and breakdown sit beside the expense list from `lg`. The admin panel switches from cards to a table at `sm`. Dialogs are bottom sheets on phones.
- **Mobile:** `useLayout()` (from `useWindowDimensions`) switches to a tablet layout at 768 pt. It shows 4 summary cards per row, the panels side by side, more media columns, and two admin columns. Content is capped at 1100 pt wide.

## Getting started

```bash
npm install
```

Environment variables (from Supabase → Project Settings → API Keys):

- `apps/web/.env.local`: copy `apps/web/.env.example`. Uses `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- `apps/mobile/.env.local`: copy `apps/mobile/.env.example`. Uses `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Run the apps from the repo root:

```bash
npm run dev        # web at http://localhost:3000
npm run mobile     # Expo dev server: scan the QR code with Expo Go, or press w (web), i (iOS), a (Android)
```

Checks:

```bash
npm run typecheck  # all workspaces
npm run lint       # web
npm test           # core unit tests
npm run build      # production build of the web app
```

## Paid consultations (Tap Payments)

Customers can book a paid money-coaching session ("Book a money coach" on the web, the calendar icon in the app).

1. **Pay button → hosted checkout → return.** The app creates a booking (service, time, notes only). The `booking-checkout` edge function creates a Tap charge (`src_all`: KNET and cards) and returns Tap's hosted page URL. Tap sends the customer back to `/payment/return`, which shows no result on purpose.
2. **The webhook decides.** Tap POSTs to the `tap-webhook` edge function. It checks the `hashstring` HMAC signature, fetches the charge again from Tap with the secret key, and only then sets the booking to `paid`. Returning from checkout also asks the server to re-check with Tap, in case the webhook is late.
3. **`payment_status` is locked at the column level.** Signed-in users have no `UPDATE` privilege on `bookings`, and `INSERT` only on `service_id`, `starts_at` and `notes`. A trigger fills in the price from `consultation_services`. Only the edge functions (service role) write payment columns.
4. **Bad weather.**
   - Declined card: the booking becomes `failed` and "Try again" starts a new attempt.
   - Abandoned checkout: the slot is held for 35 minutes and Tap's page expires after 30, so the booking then shows "Checkout expired".
   - Double-tap: the UI ignores a second tap, and one Tap idempotency key per attempt means Tap returns the same charge.
   - Duplicate webhook: it is logged once in `payment_events` (unique charge and status), and `paid` is never undone.

Setup: set the edge-function secrets, using the test key while developing.

```bash
npx supabase secrets set TAP_SECRET_KEY=sk_test_... SITE_URL=https://budget-tracker-nu-wheat.vercel.app --project-ref jronfxwqcukvxjdswjus
```

Test cards: MasterCard `5123450000000008`, expiry `01/39`, CVV `100` is approved. Expiry `05/22` is declined. For KNET, use `8888880000000001`, expiry `09/30`, PIN `1234`.

## Deploying the web app

On Vercel, the project's **Root Directory** must be `apps/web`. Vercel installs the whole workspace from the root lockfile and builds Next.js from there.

## Adding things

- **A category:** add it to `CATEGORIES` in `packages/core/src/domain/constants.ts` and to the database check constraint, with a migration in `supabase/migrations/`.
- **A calculation:** write it as a pure function in `domain/selectors.ts` with a test, then expose it through a hook if a screen needs it.
- **A Supabase call:** add it to `api/repository.ts`, then wrap it in a store action (for shared state) or a hook (for screen-local state).
