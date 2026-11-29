# eCore Business Website

Responsive B2B business information, marketing database, and lead generation
website built with Next.js, TypeScript, Tailwind CSS, and React.

## Architecture

- `src/app/` contains marketing pages and App Router API handlers.
- `src/components/` contains reusable marketing, form, and admin UI.
- `src/lib/` contains server-only MongoDB storage, authentication, rate
  limiting, email, and private object-storage helpers.
- `src/models/` contains the Mongoose models and indexes used by production.
- `src/types/records.ts` defines the persisted record types.
- `src/utils/` contains Zod validation schemas and shared API contracts.
- `public/` contains static artwork. Product files are stored as private
  authenticated Cloudinary assets and are not placed in `public/`; existing
  private S3-compatible object references remain supported.
- `scripts/` contains local admin setup, seed utilities, and tests.

All environments use MongoDB through Mongoose. Contact submissions, enquiries,
download requests, newsletter subscriptions, products, services, admin users,
sessions, rate limits, and site content are stored in separate MongoDB
collections with unique, query, and expiry indexes.

Admin passwords use salted scrypt hashes. Session cookies contain opaque tokens;
only SHA-256 token hashes are persisted. Role checks and same-origin checks
remain enforced by the API. MongoDB admin email addresses, product names,
service slugs, and newsletter addresses are unique; expired sessions and rate
limit buckets are removed by MongoDB TTL indexes.

## Run locally

Requirements: Node.js 22–24 and npm.

```powershell
npm install
Copy-Item .env.example .env.local
# Set MONGODB_URI in .env.local before starting the application.
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Create an admin account
after configuring `MONGODB_URI`:

```powershell
npm run create:admin -- admin@example.com "Admin Name" superadmin
```

Enter and confirm a 12–128 character password at the hidden prompts. Sign in at
`/admin/login`. The account is saved in MongoDB.

Seed the default products, services, FAQs, testimonials, and contact details:

```powershell
npm run seed:products
npm run seed:admin-content
```

Import existing records from `.local-data/store.json` into MongoDB with
`npm run migrate:local-data` after configuring `MONGODB_URI`. The import skips
records already present; keep the local file until you verify the migrated data.

Contact and general enquiry forms save to MongoDB. SMTP notification is sent
only when valid SMTP settings are configured; otherwise the API reports that
the notification is delayed. Valid sample requests are saved even when their
sample file is unavailable; the response clearly tells the customer that the
team will follow up instead of presenting a fake download link. New product
images and database files use the server-side Cloudinary integration. Existing
S3-backed files still require private S3-compatible storage credentials.
Configure `DOWNLOAD_TOKEN_SECRET` with at least 32 random characters for
expiring sample-request links. Never use `NEXT_PUBLIC_*` variables for secrets.

Set `MONGODB_URI` in an ignored `.env.local` file. Never commit the URI or
expose it through a `NEXT_PUBLIC_*` variable.

## API overview

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /api/contact` | Public, rate-limited | Validate and save a contact submission |
| `POST /api/enquiries` | Public, rate-limited | Validate and save a general enquiry |
| `GET /api/enquiries` | Session | Search and paginate contact submissions and enquiries |
| `GET/PATCH/DELETE /api/enquiries/[id]` | Session / admin | Read, update, or delete an enquiry |
| `POST /api/newsletter` | Public, rate-limited | Save a deduplicated newsletter subscription |
| `POST /api/admin/login` | Public, rate-limited | Issue a session cookie |
| `POST /api/admin/logout` | Session | Revoke the current session |
| `GET /api/admin/session` | Session | Return the current admin identity |
| `GET /api/admin/dashboard` | Session | CRM statistics and seven-day activity |
| `GET/POST /api/products` | Public / admin | List active products or create one |
| `GET/PATCH/DELETE /api/products/[id]` | Public / admin | Read, update, or deactivate a product |
| `GET /api/admin/products` | Admin | Search and manage all products |
| `POST /api/admin/uploads?kind=image\|sample` | Admin | Upload product artwork or private product files |
| `GET /api/admin/products/[id]/files/[fileId]` | Admin | View an attached product file |
| `GET /api/products/[id]/sample` | Public | Download a limited or explicitly approved product sample |
| `POST /api/demo-payments` | Public, rate-limited | Start a product-specific demo payment |
| `POST /api/demo-payments/[transactionId]/complete` | Demo session | Record a simulated success or failure |
| `GET /api/products/[id]/files/[fileId]/download` | Successful demo session | Download an original product file |
| `GET/POST /api/admin/services` | Admin | Search, list, and create services |
| `PATCH/DELETE /api/admin/services/[id]` | Admin | Edit or deactivate a service |
| `GET/PATCH /api/admin/content` | Admin | Manage FAQs, testimonials, and contact details |
| `POST /api/download-requests` | Public, rate-limited | Save a sample request and issue a link when available |
| `GET /api/download-requests` | Session | Search sample requests |
| `GET /api/downloads/[token]` | Signed token | Download only the requested safe sample |

Public forms retain server-side Zod validation, honeypots, and rate limiting.
Product/service deletion deactivates records. Uploaded files remain private and
are validated before attachment to products.
The demo-payment flow records simulated transactions only; it does not contact
a live payment provider or process real money. Full-file downloads require a
successful demo purchase tied to the same HttpOnly browser session and product.

## Validation

```powershell
npm run typecheck
npm run lint
npm run test:security
npm run test:database
npm run test:email
npm run build
```

`test:email` uses a local SMTP stub and sends no external email.

## Deployment

For Vercel production, configure `MONGODB_URI`, `SITE_URL`, a strong
`DOWNLOAD_TOKEN_SECRET`, and `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` in Project Settings → Environment Variables. `SITE_URL`
must be the HTTPS origin of the production site. If `SITE_URL` is omitted, the
app can use Vercel's system-provided production domain when system environment
variables are enabled. Vercel production builds fail early when MongoDB is not
configured. Keep SMTP and S3 credentials unset until those services are
configured; enquiry submissions are still saved in MongoDB when SMTP is
unavailable. S3 credentials are needed only for records still referencing
S3-compatible objects.

Seed initial products, services, and public content with the seed scripts after
setting the intended `MONGODB_URI`. Create the first production administrator
with `npm run create:admin` in an interactive terminal.

## Data flow

```text
Browser
  ├─ Next.js pages and admin dashboard
  ├─ Axios → route handlers → Zod validation / MongoDB-backed rate limits
  │    └─ MongoDB via Mongoose
  ├─ SMTP TLS → enquiry notification mailbox (optional)
  ├─ server-signed Cloudinary uploads → authenticated private product files
  └─ private S3-compatible storage → legacy product file references
```
