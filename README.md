# green_souq_firebase
Firebase backend for Green Souq. Dev project: `greensoouq-dev`.

## Structure
- `functions/src` — HTTPS REST API (Firebase Cloud Functions v2), exported as `api`
- `firestore.rules` — client access rules (all writes go through the Functions)
- `storage.rules` — public read of media, no client writes
- `firestore.indexes.json` — query indexes

## Base URL
- Dev: `https://europe-west1-greensouq-dev.cloudfunctions.net/api`
- Prod: `https://europe-west1-green-soouq.cloudfunctions.net/api`

The function is exported as `api`, so the cloudfunctions URL already contains
`/api`. Routes below are relative to that base.

## Environment variables (functions)
| Name | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project URL (optional; enables Supabase writes) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Media uploads |

When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set, notifications are
also stored in the Supabase `notifications` table (best-effort) in addition to
Firestore and FCM push.

## Routes
| Method | Path | Notes |
|---|---|---|
| POST | `/auth/sign-up` | Profile for an authenticated Firebase user |
| POST | `/auth/token` | Returns the Firebase ID token + user type |
| POST | `/auth/check` | Validates the session |
| POST | `/auth/logout` | Revokes refresh tokens |
| GET/POST | `/user/profile` | Read / update the profile |
| GET | `/user/shops` | Shops and tools merchants, paginated |
| GET | `/user/shops/:id` | Shop detail |
| POST | `/user/shops/:id/visit` | Visit log |
| POST | `/user/shops/suggestions` | Suggest a shop |
| GET | `/user/sales-engineers` | Sales and field engineers |
| POST | `/user/users/:id/visit` | Visit log |
| POST | `/user/ratings` | Rate a user (updates average and count) |
| GET/POST | `/user/cmnts` | Comments |
| POST | `/user/reports`, `/user/hides` | Moderation |
| POST | `/user/devices` | FCM device registration |
| GET/POST | `/user/posts` | Feed and create post |
| DELETE | `/user/posts/:id` | Delete own post |
| POST | `/user/posts/presigned` | Upload slot for post media |
| POST | `/user/likes` | Toggle a post like |
| GET/POST | `/user/products` | Products of a seller |
| POST | `/user/products/:id/orders` | Request a quantity |
| GET | `/user/product-orders` | Orders of a product |
| POST | `/user/product-orders/:id/status` | Seller updates an order |
| GET | `/user/notifications` | Latest notifications |
| POST | `/user/notifications/:id/read`, `/read-all` | Mark read |
| GET | `/user/jobs` | Jobs, paginated |
| GET | `/user/get-apk-link` | APK download URL |

## Uploads
`POST /user/posts/presigned` and `POST /user/profile/presigned` take
`{ "extension": "png" }` and return `disk: "s3"`, an absolute `upload_url`,
`file_path` (public download URL) and `content_type`. The client PUTs the raw
file bytes to `upload_url`; the function writes them to Firebase Storage.
The upload slot is single use and expires after 10 minutes.

Set `API_BASE_URL` only if the API is served from a different host than the
Cloud Functions default.

## Local test
```bash
firebase emulators:start --only auth,firestore,functions,storage --project greensoouq-dev
```
The Java runtime must be version 21 or newer for the Firestore and Storage
emulators.

## Deploy
Only after explicit request:
`npm --prefix functions run deploy`
or `firebase deploy --only functions,firestore,storage --project dev`
