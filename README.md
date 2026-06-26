# LeanIX Report Foundation

Minimal scaffold for a LeanIX Custom Report — React 18 + TypeScript + Vite.  
Clone, configure credentials, `npm run dev` and you're running.

---

## Prerequisites

- Node.js 18+
- npm 9+
- Access to a LeanIX workspace (only needed for upload/production)

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server (uses mock data — no LeanIX account needed)
npm run dev
```

---

## Upload to LeanIX

### 1. Configure workspace credentials

Copy `lxr.json.example` to `lxr.json` and fill in your details:

```bash
cp lxr.json.example lxr.json
```

```json
{
  "host": "your-workspace.leanix.net",
  "apitoken": "your-api-token-here"
}
```

> `lxr.json` is in `.gitignore` and must never be committed.

### 2. Adjust the report ID

In `package.json`, set a unique ID for your workspace:

```json
"leanixReport": {
  "id": "net.myorg.my_report_name",
  "title": "My Report Title"
}
```

The ID must be unique across the workspace and uses reverse-domain style.

### 3. Bump version and upload

LeanIX rejects uploads with a version it already knows. Increment before every upload:

```bash
# bump version in package.json (e.g. 1.0.0 → 1.0.1), then:
npm run upload
```

---

## Project structure

```
src/
  api/
    graphql.ts      # GraphQL queries + paginated fetching helper
  mock/
    inject.ts       # Local dev mock (loaded only when DEV=true)
  types.ts          # Shared TypeScript interfaces
  App.tsx           # Main component — SDK init, facet filter, render
  main.tsx          # Entry point (injects mock in DEV mode)
  index.css         # Base styles

lxr.json.example    # Template for workspace credentials
```

---

## How it works

| Mode | Data source |
|---|---|
| `npm run dev` | `src/mock/inject.ts` replaces the LeanIX SDK with a no-op and sets mock fact sheets on `window.__MOCK_FACT_SHEETS__` |
| `npm run upload` / production | LeanIX host injects the real SDK; `App.tsx` calls `lx.ready({ facets: [...] })` to enable the native filter bar |

---

## Extending the report

1. Add fields to the `FactSheet` interface in `src/types.ts`
2. Add those fields to `facets[0].attributes` in `App.tsx`
3. Update the mock data in `src/mock/inject.ts` to match
4. For direct GraphQL queries (without facets), use `fetchAllFactSheets` from `src/api/graphql.ts` as a reference
