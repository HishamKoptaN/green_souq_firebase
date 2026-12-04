# green_souq_firebase
Firebase backend mirror for Green Souq. Dev-only: `greensoouq-dev`.

## Structure
- `functions/src` — HTTPS REST API (Firebase Cloud Functions v2)
- `firestore.rules` — client access rules (writes go through Functions)
- `firestore.indexes.json` — query indexes

## Deploy
Only after explicit request:
`npm --prefix functions run deploy`
