# AI Price Scanner Tunisia 🛒🇹🇳

A production-ready Expo React Native (TypeScript) app for comparing supermarket
prices across Tunisia via community-submitted, admin-moderated pricing data.

**Stack:** Expo Router · TypeScript · Supabase (Auth + Postgres + Storage + Realtime) ·
SQLite (offline cache) · react-native-maps · react-native-paper · zustand · i18next.
No paid APIs are required (no OpenAI, no Stripe, no Google Cloud billing beyond the
free Maps SDK usage tier).

---

## 1. Prerequisites

- Node.js 18+ and npm
- A free [Supabase](https://supabase.com) account/project
- Expo Go app on your Android phone (for quick testing), or an Android emulator
- (Optional, for maps) A Google Maps API key — the app runs without one but the
  map screen needs it on Android for `react-native-maps` to render tiles.

---

## 2. Supabase Setup

1. Create a new Supabase project (free tier).
2. Open **SQL Editor** and run the three files in this exact order:
   1. `supabase/schema.sql` — tables, triggers, indexes, seed categories
   2. `supabase/policies.sql` — Row Level Security policies for every table
   3. `supabase/storage.sql` — storage buckets + policies for product/price photos
3. Go to **Project Settings → API** and copy:
   - `Project URL`
   - `anon public` key
4. Promote yourself to admin so you can access the in-app admin panel:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
   (Sign up in the app first so the row exists, then run this.)

---

## 3. Project Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
```

Edit `.env`:
```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

If you have a Google Maps API key, put it in `app.json` under
`expo.android.config.googleMaps.apiKey` (replace the placeholder).

---

## 4. Run the App (Expo Go)

```bash
npx expo start
```

Scan the QR code with the Expo Go app on your Android phone. That's it —
auth, barcode scanning, maps, offline cache, and notifications all work in
Expo Go on a physical device (camera and location permissions will prompt
on first use).

Notes:
- Push notification tokens only register on a **physical device** (not
  simulators/emulators) — this is enforced in `services/notificationService.ts`.
- `react-native-maps` requires Google Play services, so use a real Android
  device or an emulator with Play Store images, not a bare AVD.

---

## 5. End-to-End Flow You Can Test Immediately

1. **Sign up** with an email/password (check your inbox — Supabase sends a
   confirmation email by default; you can disable "confirm email" in
   Supabase Auth settings for faster local testing).
2. **Scan tab** → scan any barcode (e.g. any product at home). If it's not
   in the database yet, you'll land on **Add Product** — fill in a name and
   save.
3. On the **product page**, tap **Add a price**, pick/allow a nearby store
   (or one will be listed from whatever you've seeded), enter a price, and
   submit. This price is `pending` until approved.
4. Promote your account to `admin` (SQL command above), then open
   **Profile → Admin Panel → Pending Prices** and approve it.
5. Go back to the product page — thanks to the Supabase Realtime
   subscription, the approved price appears automatically (no manual
   refresh needed), and it's now included in `price_history` for the chart.
6. Favorite the product and set a target price — if a future approved price
   drops below it, a notification row is created automatically by a
   Postgres trigger (`fn_notify_price_drop`) and pushed live to the
   Notifications screen.

---

## 6. Building an Android APK (EAS Build — free tier)

```bash
npm install -g eas-cli
eas login
eas build:configure
```

This generates an `eas.json`. For a quick installable APK (not an AAB for
Play Store), use a preview profile:

```json
{
  "build": {
    "preview": {
      "android": {
        "buildType": "apk"
      }
    }
  }
}
```

Then run:

```bash
eas build --platform android --profile preview
```

EAS will build in the cloud and give you a download link for the `.apk`
when finished (free tier includes a limited number of builds/month, no
credit card required). Install it directly on an Android device
("unknown sources" install).

For a full Play Store release later, use `eas build --platform android --profile production`
with `"buildType": "app-bundle"` and follow EAS's Play Store submission guide.

---

## 7. Project Structure

```
app/                        Expo Router file-based routes
├── _layout.tsx              Root layout — auth bootstrap, redirect logic, providers
├── (auth)/                  Public routes (redirect target when logged out)
│   ├── login.tsx
│   ├── signup.tsx
│   └── forgot-password.tsx
├── (tabs)/                  Main app (bottom tab bar), requires auth
│   ├── index.tsx             Home
│   ├── scanner.tsx           Barcode scanner
│   ├── search.tsx            Text search
│   ├── map.tsx                Nearby stores map
│   └── profile.tsx           Profile, language switch, logout, admin entry
├── product/
│   ├── [id].tsx               Product detail: prices, history chart, add price, favorite
│   └── new.tsx                 Create product (after unknown barcode scan)
├── store/[id].tsx             Store detail: all approved prices at that store
├── favorites.tsx               Favorites list + price-drop target price
├── my-prices.tsx                User's own submission history + status
├── notifications.tsx             In-app notifications, realtime
└── admin/                      Protected subtree — see app/admin/_layout.tsx guard
    ├── _layout.tsx               Role-gate: blocks non-admin/moderator for ALL admin/* routes
    ├── index.tsx                  Dashboard analytics
    ├── pending-prices.tsx          Approve/reject community prices
    ├── products.tsx                 Verify/delete products
    ├── users.tsx                     Ban/unban, change roles
    └── reports.tsx                   Resolve/dismiss user reports

components/                  Reusable UI: ProductCard, AddPriceModal, PriceHistoryChart, etc.
services/                    All business logic + Supabase/SQLite access — the API layer
├── supabase.ts                Supabase client (session persisted via AsyncStorage)
├── authService.ts / authStore.ts   Auth actions + global zustand session state
├── productService.ts           Product CRUD/search (offline-fallback via SQLite)
├── priceService.ts               Price submission, approval, history, offline queue
├── storeService.ts                 Store CRUD + nearby search (Haversine)
├── favoriteService.ts               Favorites CRUD
├── storageService.ts                  Supabase Storage photo uploads
├── notificationService.ts              Push registration + realtime notifications
├── adminService.ts                       Dashboard analytics counts
└── i18n.ts                                 ar/fr/en + RTL handling

database/offlineDb.ts        SQLite: cached products/prices/favorites, offline submission queue
supabase/                    schema.sql, policies.sql, storage.sql — run once in SQL Editor
types/index.ts                Shared TypeScript types matching the DB schema
locales/{ar,fr,en}.json        Translation strings
```

---

## 8. Security Model (RLS Summary)

- **Public read**: products, stores, categories, approved prices, price history.
- **Private**: a user's own favorites, notifications, and their own
  pending/rejected price submissions (others can't see your rejected spam).
- **Staff-only** (`role = 'admin' | 'moderator'`): approving/rejecting
  prices, deleting products, banning users, resolving reports — all
  enforced at the database level via `fn_is_staff()`, not just hidden in
  the UI. The in-app admin route guard (`app/admin/_layout.tsx`) is a UX
  convenience; RLS is what actually stops a non-admin from writing
  privileged data even if they inspect network requests.
- **Storage**: users can only upload into a folder named after their own
  `auth.uid()`; anyone can read (public product/price photos); staff or the
  original uploader can delete.

---

## 9. Known Limitations (by design, free-tier / Expo Go constraints)

- **Voice search**: not implemented as a custom mic button — real speech-to-text
  needs a native module (`@react-native-voice/voice`) requiring an EAS
  development build, which falls outside Expo Go. The OS keyboard's built-in
  dictation already works in the search box.
- **Maps on Android** need a Google Maps API key for tile rendering in
  production builds; Expo Go uses a shared dev key with limited quota.
- **Push notifications** require a physical device and, for production,
  an EAS push credential setup (`eas credentials`) — in-app (Realtime-backed)
  notifications work everywhere regardless.
