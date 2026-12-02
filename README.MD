# Example: Express backend evaluating Vantuko rules

A minimal Express backend that loads published Vantuko decision rules into the
`vantuko-rules-sdk` engine and evaluates them per tenant on every request.

Visit [Documentation](https://vantuko.co.in) for complete details.

## Run

```sh
cd examples/express
cp .env.example .env   # fill in WORKSPACE_ID and VANTOKU_TOKEN
pnpm install
pnpm start             # or: npx tsc && node dist/index.js
```

The server exposes:

- `POST /evaluate` — runs the rule for the tenant in `X-Tenant-Key` against the
  request body and returns the decision.
- `POST /checkout` — same evaluation, then applies `discountPercent` in
  application code (side effects stay out of the rule graph).

## Environment

| variable | example | description |
|----------|---------|-------------|
| `PORT` | `3002` | server port |
| `VANTOKU_API` | `http://localhost:3000/api/v1` | Vantuko backend base URL |
| `WORKSPACE_ID` | `...uuid...` | your Vantuko workspace id |
| `VANTOKU_TOKEN` | `...` | workspace-scoped Vantuko access token |
| `RULE_FILE_SLUG` | `cart-discount.json` | rule file slug to evaluate |
| `RULE_TRACE` | `true` | include Engine speed trace |

## Request

```http
POST http://localhost:3002/evaluate
Content-Type: application/json
X-Tenant-Key: hero-corp

{ "cartTotal": 1000, "customerTier": "GOLD" }
```

Response:

```json
{
  "decision": { "discountPercent": 15 },
  "performance": "...",
  "trace": { ... }
}
```

## How it works

1. At startup, `VantukoApiRulesLoader` fetches published rules from the Vantuko
   backend (`GET /workspaces/:id/rules/published`).
2. Rules are compiled once and cached by content hash.
3. Each request resolves the tenant via `X-Tenant-Key` and calls
   `engine.evaluateForTenant(...)`, which falls back to workspace-wide (shared)
   rules when no tenant-specific rule matches.

## Deploying updates

When a product team publishes a rule in Vantuko and the PR merges to GitHub,
restart (or refresh) this service so it re-compiles the latest decision graphs.
See `engine.refresh(loader)` in the SDK for a no-restart reload option.