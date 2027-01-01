# Customized by Emma

An online shop for a small handmade gift business. Visitors browse products, add them to a cart and send an order request. The owner arranges payment and pickup in person, so there's no checkout. The owner runs the shop from an admin dashboard: editing products and market dates, tracking orders and reading visitor analytics.

**Live site:** [customizedbyemma.netlify.app](https://customizedbyemma.netlify.app)

## Features

**For visitors**
- Product catalog with search from the header, tag filters, sorting and a "Shop by category" row built from the most-used tags
- Product pages with size, price and "You may also like" suggestions
- Customer reviews on the product page, some with a photo
- Several photos per product, with a magnifier on hover and a full-screen view with zoom and swipe
- A cart that is saved in the browser. Each time it opens, it refreshes prices and drops products that were hidden or deleted
- An order request page in two steps: photos or a description for each product (a product can require either one, or both), or for each one when there are several of the same product, then the visitor's details. The request is saved, the owner is emailed, and the visitor sees a confirmation
- A contact form that takes up to 4 photos, an About page, a help page and a list of upcoming craft markets

**For the owner**
- Add, edit and hide products right on the page, with photo upload to file storage
- Give a product several sizes, each with its own price
- Mark a product as needing photos or a description from the customer
- Choose a product's main photo in its form, and drag its photos into order on the product page
- Add and remove customer reviews on each product's page, with an optional name and photo
- Manage upcoming market dates. Past dates drop off by themselves
- Order requests with status tracking (to fulfil, in progress, ready, delivered, canceled), filters and search, with the customer's photos under each item
- Visitor analytics: visits over time, referrers, and per-product clicks, cart additions and requested quantities. The owner's own visits are left out
- Password change from the admin area

## Tech stack

| Area | Tools |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router, MUI, Recharts |
| Shared UI | [`sosk-ui-lib`](https://www.npmjs.com/package/sosk-ui-lib), my own component library, published to npm |
| Backend | Supabase: Postgres with row-level security, Auth, Storage, Edge Functions (Deno) |
| Email | Resend, called from a Supabase Edge Function |
| Hosting and CI | Netlify, GitHub Actions |
| Testing | Vitest in browser mode (Chromium through Playwright), Testing Library |

## How an order request works

```
Browser ──rpc──▶ submit_order_request (Postgres)
   │               looks up current names, prices and visibility
   │               saves the order_requests row
   │
   ├─ uploads the photos to private storage, with links from notify-owner
   ▼
notify-owner Edge Function ◀──pg_net── a job every 5 minutes, for orders
   │  loads the row and its photos       that weren't emailed
   │  builds the email
   ▼
 Resend ──▶ owner's inbox, one email per order
   │
   └─ marks the row email_sent
```

- **The server sets the prices.** The browser only sends product IDs and quantities. The database function works out names and prices from the current products and skips hidden or deleted ones.
- **The order is saved before any email goes out.** If the email fails or the visitor closes the page, a database job sends it 15 to 20 minutes after the order. An order that still isn't emailed is flagged in the admin dashboard. Resend gets an idempotency key, so a retry never sends the email twice.
- **The browser holds no email keys.** The Edge Function's Resend key lives in Supabase's secret storage. The browser can only ask it to email a saved order that hasn't been emailed yet. Calls from the database carry a shared secret.
- **Access rules are enforced in the database.** Row-level security lets visitors insert order requests and contact messages but never read them. Only signed-in users can read them or edit the catalog.

Saving a contact message without photos triggers the same function.

Messages with photos go from the form straight to the same function, because the photos aren't saved in the database. The browser shrinks them first. Anyone can send these, so the function checks the number, size and real file type of the photos itself, and limits how many messages it accepts per hour. It emails the photos to the owner as attachments, then saves the message without them. They aren't stored anywhere. If the email fails, nothing is saved and the visitor is asked to try again.

Photos added to an order request are emailed at full quality, as the exact files the visitor chose. The Edge Function doesn't have the memory or processor time to pass them on itself, so the browser uploads them to a private storage bucket and Resend attaches them from short-lived links. Each file is named after its item, and the email shows a small preview of it under that item when there's room. All of an order's photos share one email, which has room for 25 MB. If they're larger than that, the browser shrinks the biggest ones just enough to fit.

The function only gives upload links once per order, for up to 30 photos of items in an order placed within the last hour. The originals are deleted a few hours after the email goes out. The browser also uploads a small copy of each photo, which the admin area shows. The copies are deleted 30 days after the order is delivered or canceled. There's room for 40 originals (400 MB at most) at a time and 1,250 copies (500 MB at most), so they can't fill the shop's storage. When there's no room for an original, the email gets the small copy and says so.

## Testing and CI

- About 270 tests in 31 files. They cover the catalog, search and filters, product photos, the contact form, the cart, order requests, the admin dashboard, analytics, market dates and the email templates.
- The tests run in a real Chromium browser through Vitest browser mode, not jsdom.
- GitHub Actions runs the tests on every pull request to `main`.
- A second workflow deploys the Edge Functions to Supabase when `supabase/functions/` changes on `main`.
- Netlify rebuilds and deploys the site on every push to `main`.

## Project structure

```
src/
├── pages/        Routes: home, product, about, help, sign-in, admin
├── components/   Shop UI: header, cart drawer, forms, order list, markets
├── contexts/     Auth, cart and shop search state
├── hooks/        Data loading and analytics tracking
├── lib/          Supabase queries and pure logic (cart, categories, dates)
├── theme/        MUI palette and theme
└── tests/        Vitest browser tests
supabase/
├── functions/notify-owner/     Edge Function that sends the emails
└── sql/                        Database setup for emails, market dates, product photos and reviews
```

## Running locally

```bash
npm install
npm run dev
```

Create a `.env` file with your Supabase project's values:

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Other commands:

- `npm test` runs the test suite. It needs Playwright's Chromium: `npx playwright install chromium`.
- `npm run build` type-checks the project and builds it.
- `npm run dev:all` also runs `sosk-ui-lib` in watch mode from a sibling folder, so changes to shared components show up straight away.

### Product photos setup

Run `supabase/sql/product-photos.sql` in the SQL editor. Until then, products can only have one photo.

### Product reviews setup

Run `supabase/sql/product-reviews.sql` in the SQL editor. Until then, visitors see no reviews and the owner sees an error in that section.

### Order photos setup

After the email setup below, run `supabase/sql/order-photos.sql` in the SQL editor. Order emails need it too. Run it before deploying a version of the site that uses it.

### Email setup

1. Edge Function secrets: `RESEND_API_KEY`, `OWNER_EMAIL`, `NOTIFY_OWNER_SECRET`, and optionally `EMAIL_FROM`.
2. Supabase Vault secrets: `notify_owner_url` and `notify_owner_secret`. The second one matches `NOTIFY_OWNER_SECRET`.
3. Run `supabase/sql/server-email.sql` in the SQL editor.
4. For the deploy workflow, add the GitHub Actions secrets `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_ID`.

## Background

The project started from `sosk-scaf`, my own React and Supabase starter kit, installed with [`create-sosk-scaf`](https://www.npmjs.com/package/create-sosk-scaf). The starter kit provided the sign-in, admin area, analytics and theming. While building the shop, I moved general pieces into `sosk-ui-lib`: the hero banner, product cards and grid, search box, contact form, category tiles and more. The shop-specific logic stays here.
