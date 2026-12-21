# Restaurant QR API

Express 5 and TypeScript API backed by MongoDB and Mongoose. Node.js 22.6 or newer runs the TypeScript source through Node's built-in type stripping, so no transpilation package is required. This strips types at runtime; it does not perform static type checking.

## Setup

From this directory:

```sh
npm install
```

Set `MONGODB_URI`, `PORT`, `FRONTEND_URL`, and `STAFF_API_KEY` in `.env`. If `.env` already exists, keep it and add any missing variables; do not replace its contents. `.env.example` shows the expected names and local-development defaults. The MongoDB URI should point to a development database while developing.

Staff account sign-in supports email/password and Google Identity Services. Set `STAFF_ADMIN_EMAIL` to the restaurant owner/admin email and `GOOGLE_CLIENT_ID` to a Google OAuth Web client ID; set the same client ID as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the frontend environment. Add each frontend origin (local `http://localhost:3000` and the business’s production HTTPS origin) to the OAuth client’s authorized JavaScript origins. The first admin must sign in with a Google account that matches `STAFF_ADMIN_EMAIL`; new signup requests are held pending until that admin approves them from **Staff access**. Admins can revoke and restore staff access there. The app verifies account approval against MongoDB on staff page and API requests, so revocation also invalidates existing sessions. Existing shared `STAFF_LOGIN_USERNAME` / `STAFF_LOGIN_PASSWORD` sign-in is disabled. Staff password hashes use salted scrypt and are never returned by the API.

## Multi-restaurant setup

The application uses a shared frontend/backend with a separate MongoDB database for each restaurant. A small platform registry database (default `restaurant_platform`) maps the QR/login slug to that restaurant's database, owner email, display identity, callback origin, and payment-provider configuration. Menu, category, table, order, and staff-account models resolve against the active restaurant database for each request. Staff sessions and live order socket rooms also carry the restaurant slug. This gives each business its own data boundary while keeping one application deployment to maintain.

The existing restaurant remains the default tenant. `DEFAULT_TENANT_SLUG` defaults to `himalayan`, and `DEFAULT_TENANT_DATABASE` defaults to the database name in `MONGODB_URI` (so existing data remains in place). `TENANT_REGISTRY_DB` defaults to `restaurant_platform`. The first API startup registers or updates the default restaurant using `STAFF_ADMIN_EMAIL`, `DEFAULT_RESTAURANT_NAME`, `DEFAULT_RESTAURANT_TAGLINE`, and the default payment variables.

To register another restaurant, set these environment variables for one command and run `npm run tenant:create`:

```sh
TENANT_SLUG=everest-kitchen TENANT_NAME="Everest Kitchen" TENANT_DATABASE=everest_kitchen TENANT_ADMIN_EMAIL=owner@example.com TENANT_FRONTEND_ORIGIN=https://orders.example.com npm run tenant:create
```

PowerShell example:

```powershell
$env:TENANT_SLUG = "everest-kitchen"
$env:TENANT_NAME = "Everest Kitchen"
$env:TENANT_DATABASE = "everest_kitchen"
$env:TENANT_ADMIN_EMAIL = "owner@example.com"
$env:TENANT_FRONTEND_ORIGIN = "https://orders.example.com"
npm run tenant:create
```

The command registers a restaurant and does not print payment secrets. Configure each merchant's provider credentials through its deployment secret manager or the tenant registry's protected administration process; never put secrets in browser variables or commit them. Add every customer/staff frontend origin to the comma-separated backend `FRONTEND_URL` allowlist and to the Google OAuth client's authorized JavaScript origins. Each restaurant's administrator signs in at `/r/<slug>/login` using the Google account matching that tenant's admin email. New staff requests are isolated to that restaurant. Platform operators set up table QR codes from the platform console; the links use the fixed route `/r/<slug>/table/<table-id>`. The original `/table/<table-id>` URLs still select the default tenant.

Restaurant admins can approve, reject, and revoke staff accounts in **Staff access**; each request checks the account status, so revoked sessions stop working. To transfer restaurant ownership, an operator runs `TENANT_SLUG=... TENANT_NEW_ADMIN_EMAIL=... npm run tenant:transfer-admin` (PowerShell: set those two environment variables before the command). The new email becomes the tenant's bootstrap admin and previous admin accounts are revoked. Use the same Google OAuth web client; the owner is selected per restaurant in the registry, not by adding a new OAuth client.

## Platform onboarding console

The public `/register-restaurant` form creates a pending application only; it does not provision a database. Applicants submit the restaurant identity and requested theme for the platform operator to review. The operator provisions the selected name, tagline, public HTTPS logo URL, and theme once; restaurant staff cannot edit these identity settings afterward. Restaurant-specific staff access uses `/r/<slug>/login`; signup uses `/r/<slug>/signup`. Set the same `PLATFORM_ADMIN_EMAILS` comma-separated allowlist in backend and frontend environments, and configure a separate random `PLATFORM_ADMIN_API_KEY` in both. Set `PLATFORM_SESSION_SECRET` in the frontend to a different random value of at least 32 characters. Platform operators sign in at `/platform/login`; the console can approve, decline, and retry a failed provisioning request. Verify the business and owner email through your own onboarding process before approving; the form does not verify email ownership or send notifications. Approval creates an empty restaurant menu and Table 1 in a separate tenant database. The restaurant administrator creates its categories and dishes in **Staff → Menu management**. The owner signs in using the email submitted in the application. Platform approval is currently shown in the console; the app does not send email notifications yet.

The platform owner Google accounts use the existing `GOOGLE_CLIENT_ID` / `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Add the deployed frontend origin to the Google OAuth authorized JavaScript origins and backend `FRONTEND_URL`. Treat the platform API key and platform session secret as production secrets, distinct from the restaurant staff API key and staff session secret. Add persistent rate limiting, email verification/notifications, audit records, and abuse protection before accepting public production signups.

Use unique database names and slugs. Separate databases in a shared MongoDB cluster provide stronger operational separation than mixing tenant IDs in collections, but they still share the cluster's compute, backups, and administrator access. For businesses requiring independent credentials, backup/restore, residency, or noisy-neighbor isolation, provision a dedicated MongoDB cluster and/or app deployment for that tenant. The platform registry must be backed up and access controlled because it contains the tenant-to-database map and payment configuration. Apply TLS, least-privilege database credentials, backups, rate limits, and monitoring before production onboarding.

Run the API and load sample categories, menu items, and table 1:

```sh
npm run seed
npm run dev
```

The seed script upserts its sample records, so it can be run again safely against a development database. For a production deployment, set a long random `STAFF_API_KEY`; staff routes reject requests when it is absent or shorter than 32 characters. This shared bearer key is a basic gate, not account-based or role-based authentication.

Run unit and HTTP tests with `npm test`. Run the opt-in MongoDB integration test with `npm run test:integration`; set `MONGODB_TEST_URI` to a separate test database whose name ends in `_test`, `-test`, or `test`. The integration test creates uniquely named records and removes only the records it created; it never uses `MONGODB_URI` or clears a database. Run the server in production with `npm start`. Use Node.js 22.6 or newer.

## API

All routes are under `/api`. Menu and category responses use `{ items: [...] }` and `{ categories: [...] }`; table lookup returns `{ table: ... }`. Orders use `{ order: ... }`.

| Method and path | Purpose | Access |
| --- | --- | --- |
| `GET /api/health` | API and MongoDB readiness | Public |
| `GET /api/menu` | Available menu items, including MongoDB IDs | Public |
| `GET /api/categories` | Active categories | Public |
| `GET /api/tables/:tableId` | Validate an active QR table | Public |
| `POST /api/orders` | Create an order | Public |
| `GET /api/payments/options` | Return configured online payment methods | Public |
| `POST /api/payments/:provider/initiate` | Create an order and start Khalti or eSewa checkout | Public |
| `POST /api/payments/:provider/verify` | Verify provider payment and release the order to staff review | Receipt-token bearer |
| `GET /api/orders/:orderId` | Retrieve an order by ID | Public; share the ID only with the customer who placed it |
| `GET /api/orders?status=pending&limit=50` | List recent orders; optional `status`, `tableId`, and `limit` filters | Staff bearer key |
| `GET /api/orders/reports/daily?date=YYYY-MM-DD` | Daily paid revenue and completed unpaid totals, using Nepal local dates | Staff bearer key |
| `PATCH /api/orders/:orderId/status` | Update an order status | Staff bearer key |
| `PATCH /api/orders/:orderId/payment-status` | Record cash received after the meal | Staff bearer key |

Create-order body (the browser must use IDs returned by `GET /api/menu`):

```json
{
  "tableId": "1",
  "paymentMethod": "cash",
  "items": [
    { "menuItemId": "65f000000000000000000001", "quantity": 2 }
  ]
}
```

The server looks up active tables and available menu items, calculates prices from MongoDB, and embeds item name/category/price/quantity snapshots in the order. The client must not submit prices. A successful request returns HTTP 201 with `order.id`, `order.total`, and `order.status`.

Status update body:

```json
{ "status": "preparing" }
```

Allowed statuses are `pending`, `preparing`, `ready`, `completed`, and `cancelled`. Staff requests send `Authorization: Bearer <STAFF_API_KEY>`.

For cash-at-table orders, `paymentStatus` starts as `unpaid`. After serving the meal and receiving cash, staff may send `PATCH /api/orders/:orderId/payment-status` with `{ "status": "paid" }`. The API rejects this update unless the order is completed. Khalti and eSewa orders start as `pending`/`awaiting_payment` and are excluded from staff approval until server-side verification succeeds. Khalti completion uses the provider lookup API; eSewa completion verifies its signed response and then checks transaction status. Only a confirmed amount and matching order reference mark the order paid and move it to `awaiting_staff`.

Configure the provider keys in `restaurant-backend/.env`; keep these server-only. `KHALTI_ENV=test` uses Khalti's sandbox, while `ESEWA_ENV=test` uses eSewa RC. Leave both in test mode until end-to-end checkout is verified. Set the corresponding environment to `production` only with live merchant credentials. The customer checkout shows online methods only when the required server keys are configured. Sandbox payment flows require an externally reachable frontend callback URL when testing against the real provider.

The daily report counts only completed orders marked `paid` in `paidRevenue`. It separately reports completed orders still unpaid and their amount. The `date` query uses Nepal Standard Time (UTC+05:45), and all report values are calculated from MongoDB rather than a limited page of orders.

## Frontend connection

The customer table page calls this API at `http://localhost:4000/api` by default. To use another address, set `NEXT_PUBLIC_API_URL` in the frontend environment, for example `https://api.example.com/api`. The API's `FRONTEND_URL` may contain a comma-separated list of permitted browser origins.

## Data model and protection notes

Within each restaurant database, `Category`, `MenuItem`, `RestaurantTable`, `Order`, and `StaffAccount` are separate MongoDB collections. `Order` stores `OrderItem` subdocuments with the purchased item name and unit price, so later menu edits do not change historical receipts. MongoDB writes each order and all its items as one document. Public order lookup and payment confirmation use a receipt token. Staff API routes also require the server-side staff API key and approved account session at the frontend boundary.

## Live staff order updates

The API serves Socket.IO on the same host and port as Express. The frontend's staff-only `/api/staff/socket-token` route checks the signed-in staff session, then requests a five-minute socket token from `GET /api/staff/socket-token` using the server-side `STAFF_API_KEY`. Socket clients must present this signed token to connect. The server sends the `orders:changed` event after an order is created or staff accepts/rejects it or updates its kitchen status. Accepting an order releases it directly to the kitchen; customers do not enter a confirmation code. The event contains no order details; the dashboard reloads those through its existing staff-authenticated REST route. The dashboard keeps its 15-second refresh as a fallback if the socket is unavailable.
