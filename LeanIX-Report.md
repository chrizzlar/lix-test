# LeanIX Custom Reports — Entwicklungs-Referenz

> Aufgebaut aus praktischer Erfahrung mit dem IT-Landscape City Report und dem EA Quality Report.
> Ziel: Nächsten Report schneller und fehlerfrei aufsetzen.

---

## 1. Technologie-Stack

| Schicht | Technologie |
|---|---|
| Framework | React 18 + TypeScript |
| Build-Tool | Vite 8 |
| LeanIX-SDK | `@leanix/reporting` (aktuell ^0.4.178) |
| Vite-Plugin | `@sap/vite-plugin-leanix-custom-report` (aktuell ^8.6.0) |
| Sprache | TypeScript strict |

### package.json Pflichtfelder

```json
{
  "name": "mein-report-name",
  "description": "Kurzbeschreibung des Reports",
  "author": "vorname.nachname@firma.com",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev":    "vite",
    "local":  "vite",
    "build":  "tsc && vite build",
    "upload": "tsc && vite build --mode upload"
  },
  "leanixReport": {
    "id":    "net.meinorg.mein_report_id",
    "title": "Anzeigename im LeanIX-Menü",
    "defaultConfig": {}
  },
  "dependencies": {
    "@leanix/reporting": "^0.4.178",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@sap/vite-plugin-leanix-custom-report": "^8.6.0",
    "@types/react": "^18.3.1",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^6.0.2",
    "typescript": "^5.5.3",
    "vite": "^8.0.14"
  }
}
```

**Wichtig:** `leanixReport.id` muss workspace-weit eindeutig sein und darf Punkte enthalten (Reverse-Domain-Stil).

---

## 2. SDK-Einstieg: `lx.init()` + `lx.ready()`

Jeder Report folgt diesem Grundmuster:

```typescript
import { lx } from '@leanix/reporting';

useEffect(() => {
  lx.init().then(() => {
    // Hier: Daten laden, Filter registrieren, etc.
    lx.ready({});   // Report signalisiert "bereit" an LeanIX-Shell
  });
}, []);
```

`lx.init()` gibt ein Promise zurück und muss VOR jeder anderen SDK-Nutzung awaited werden.  
`lx.ready({})` — ohne Facets = einfacher Report ohne Filterleiste.  
`lx.ready({ facets: [...] })` — mit nativer Filterleiste (siehe Abschnitt 5).

---

## 3. GraphQL-Zugriff

### Grundaufruf

```typescript
import { lx } from '@leanix/reporting';

const raw = await lx.executeGraphQL(query, variables);
```

- `variables` muss ein **JSON-String** sein, kein Objekt: `JSON.stringify({ after: cursor })`
- Rückgabe ist `unknown` — immer casten

### Paginierung (zwingend bei > 100 Einträgen)

```typescript
async function fetchAllPages<T>(query: string): Promise<T[]> {
  const all: T[] = [];
  let cursor: string | null = null;
  do {
    const raw = await lx.executeGraphQL(
      query,
      cursor ? JSON.stringify({ after: cursor }) : undefined,
    );

    // GraphQL-Fehler im Response-Body abfangen
    if (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>)['errors'])) {
      const errs = (raw as Record<string, unknown[]>)['errors'] as Array<{ message?: string }>;
      throw new Error(`GraphQL-Fehler: ${errs.map(e => e?.message ?? JSON.stringify(e)).join('; ')}`);
    }

    const result = raw as PagedResult<T>;
    const { edges, pageInfo } = result.allFactSheets;
    all.push(...edges.map(e => e.node));
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor !== null);
  return all;
}
```

Query-Template für Paginierung:
```graphql
query MyQuery($after: String) {
  allFactSheets(
    first: 100
    after: $after
    filter: { facetFilters: [{ facetKey: "FactSheetTypes", operator: OR, keys: ["Application"] }] }
  ) {
    pageInfo { hasNextPage endCursor }
    edges {
      node {
        id
        displayName
        ... on Application {
          # featurespezifische Felder hier
        }
      }
    }
  }
}
```

### Fehlerbehandlung (kritisch!)

`lx.executeGraphQL` wirft keine normalen Errors — Fehler kommen als:
- `Error`-Objekt
- Plain string
- Array von GraphQL-Error-Objekten `[{ message: '...' }]`
- Objekt mit `.errors`-Array

Immer dieses catch-Pattern verwenden:

```typescript
catch (err) {
  let msg = 'Unbekannter Fehler';
  if (err instanceof Error) {
    msg = err.message;
  } else if (typeof err === 'string') {
    msg = err;
  } else if (Array.isArray(err)) {
    msg = (err as Array<{ message?: string }>).map(e => e?.message ?? JSON.stringify(e)).join('; ');
  } else if (err && typeof err === 'object') {
    const o = err as Record<string, unknown>;
    if (Array.isArray(o['errors'])) {
      msg = (o['errors'] as Array<{ message?: string }>).map(e => e?.message ?? JSON.stringify(e)).join('; ');
    } else {
      msg = JSON.stringify(err);
    }
  }
  setError(msg);
}
```

---

## 4. Bekannte GraphQL-Schema-Fallstricke

### Felder die NICHT existieren (Fehler aus der Praxis)

| Falsch | Richtig |
|---|---|
| `relApplicationToInterface` | Nicht direkt verfügbar — stattdessen Interface-Fact-Sheets separat laden über `relInterfaceToProviderApplication` / `relInterfaceToConsumerApplication` |

### Interfaces laden (korrekt)

Interfaces sind eigene Fact Sheets. Verbindung zu Apps läuft über:

```graphql
query CityInterfaces($after: String) {
  allFactSheets(
    first: 100
    after: $after
    filter: { facetFilters: [{ facetKey: "FactSheetTypes", operator: OR, keys: ["Interface"] }] }
  ) {
    pageInfo { hasNextPage endCursor }
    edges {
      node {
        id
        ... on Interface {
          relInterfaceToProviderApplication {
            edges { node { factSheet { id } } }
          }
          relInterfaceToConsumerApplication {
            edges { node { factSheet { id } } }
          }
        }
      }
    }
  }
}
```

### Lifecycle-Mapping

```typescript
// phases[0].phase enthält:
// 'plan' | 'active' | 'phaseOut' | 'endOfLife'

function mapLifecycle(phases?: Array<{ phase: string }>): LifecycleCode {
  const phase = phases?.[0]?.phase ?? '';
  if (phase === 'endOfLife') return 'E';
  if (phase === 'phaseOut')  return 'M';
  if (phase === 'plan')      return 'T';
  return 'I';  // 'active' oder fallback
}
```

### BusinessCriticality-Mapping

```typescript
// Rohwert aus LeanIX: 'businessCritical' | 'missionCritical' | 'highlyImportant' | 'advantageous' | null
function mapCriticality(raw: string | null | undefined): number {
  if (!raw) return 2;
  const n = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (n === 'businesscritical') return 9.5;
  if (n === 'missioncritical')  return 8.0;
  if (n === 'highlyimportant')  return 6.5;
  if (n === 'advantageous')     return 4.5;
  return 2;
}
```

---

## 5. Native Filterleiste (Facets)

Das ist das wichtigste Feature für interaktive Reports: LeanIX zeigt eine standard Filterleiste, der Report bekommt den gefilterten Datensatz per Callback.

### Architektur-Pattern

Daten die sich MIT dem Filter ändern (z.B. Applications) → kommen per `callback`.  
Daten die sich NICHT ändern (z.B. Interfaces) → einmalig in `useRef` cachen.

```typescript
const cachedInterfaces = useRef<unknown[]>([]);

useEffect(() => {
  lx.init().then(async () => {
    // 1. Stabile Daten einmalig laden
    cachedInterfaces.current = await fetchRawInterfaces();

    // 2. Filterleiste registrieren
    lx.ready({
      facets: [{
        key: 'main',
        fixedFactSheetType: 'Application',   // Welcher FactSheet-Typ wird gefiltert
        attributes: [
          // Felder die im Callback-Datensatz verfügbar sein sollen:
          'displayName',
          'lifecycle { phases { phase startDate } }',
          'tags { name }',
          'businessCriticality',
          'relApplicationToBusinessCapability { edges { node { factSheet { id displayName } } } }',
        ],
        facetFiltersChangedCallback: () => {
          // Wird BEVOR dem neuen callback aufgerufen — UI auf "loading" setzen
          setStatus('loading');
          setError(null);
          setSelectedId(null);
        },
        callback: (data) => {
          // data = gefilterter Array von FactSheets mit den angeforderten attributes
          try {
            const city = buildCityDataFromApps(data, cachedInterfaces.current);
            setCityData(city);
            setStatus('success');
          } catch (err) {
            // Fehlerbehandlung...
          }
        },
      }],
    });
  });
}, []);
```

**Wichtig:** `attributes` im facet sind NICHT dieselben wie GraphQL-Felder — sie werden aber im GraphQL-Stil angegeben. Verschachtelte Relations müssen vollständig angegeben werden.

### Fallstricke bei Facets

- `facetFiltersChangedCallback` feuert VOR dem `callback` — gut für UI-Loading-State
- Der `callback` bekommt den **kompletten** gefilterten Datensatz, nicht nur Deltas
- `fixedFactSheetType` sperrt die Filterleiste auf einen Fact-Sheet-Typ — ohne dieses Feld ist die Auswahl frei
- `key: 'main'` ist ein beliebiger eindeutiger Bezeichner, kann auch `'apps'` etc. sein

---

## 6. Upload-Mechanik

### Voraussetzungen

- `lxr.json` (oder `.lxr.json`) im Projekt-Root mit Workspace-Credentials — wird vom Vite-Plugin gelesen
- Version in `package.json` muss bei jedem Upload **erhöht** werden (LeanIX lehnt gleiche Version ab)

### Upload-Befehl

```bash
npm run upload
# entspricht: tsc && vite build --mode upload
```

Der Vite-Upload-Mode liest `lxr.json`, bundlet und lädt direkt in den Workspace hoch.

### Workflow bei jeder Änderung

1. `npx tsc --noEmit` — TypeScript-Fehler prüfen
2. Version in `package.json` erhöhen (z.B. `1.0.7` → `1.0.8`)
3. `npm run upload`

### Typischer Upload-Output (Erfolg)

```
😅 Uploading report net.meinorg.mein_report with version "1.0.8" to workspace "MeinWorkspace"...
🥳 Report "net.meinorg.mein_report" with version "1.0.8" was uploaded to workspace "MeinWorkspace"!
```

---

## 7. Mock-Modus für lokale Entwicklung

Da `lx.executeGraphQL` nur im LeanIX-Kontext funktioniert, braucht man einen Mock für `npm run dev`.

### Pattern

```typescript
// src/mock/inject.ts — wird nur im dev-Modus importiert

// 1. Fake-lx-Objekt an window hängen (SDK simulieren)
(window as unknown as Record<string, unknown>).lx = {
  init:             () => Promise.resolve(),
  ready:            () => {},
  executeGraphQL:   () => Promise.resolve({ data: {} }),
  getCurrentConfig: () => ({}),
  publishConfig:    async () => {},
};

// 2. Mock-Daten an window hängen (App greift darauf zu)
(window as unknown as Record<string, unknown>).__MOCK_CITY_DATA__ = MOCK_DATA;
```

```typescript
// In App.tsx — Mock-Daten priorisieren
useEffect(() => {
  lx.init().then(async () => {
    const mockData = (window as unknown as Record<string, unknown>).__MOCK_CITY_DATA__ as MyData | undefined;
    if (mockData) {
      setData(mockData);
      setStatus('success');
      lx.ready({});   // Kein Facet im Mock-Modus nötig
      return;
    }
    // ... echter Daten-Fetch + lx.ready mit Facets
  });
}, []);
```

```typescript
// vite.config.ts (Beispiel)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import leanixPlugin from '@sap/vite-plugin-leanix-custom-report';

export default defineConfig({
  plugins: [react(), leanixPlugin()],
  // Mock nur in dev einbinden:
  // main.tsx: if (import.meta.env.DEV) await import('./mock/inject');
});
```

---

## 8. Projektstruktur (empfohlen)

```
src/
  api/
    graphql.ts        # Alle GraphQL-Queries + Datentransformation
  components/
    TopBar.tsx
    LeftRail.tsx
    Inspector.tsx
    Legend.tsx
    ZoomControls.tsx
  mock/
    inject.ts         # Nur lokaler Dev-Mock
  types.ts            # Zentrale TypeScript-Interfaces
  App.tsx             # Haupt-Komponente, SDK-Init, State
  main.tsx            # Entry Point (+ Mock-Import in DEV)
```

---

## 9. TypeScript-Typen (Muster)

```typescript
// types.ts
export type LifecycleCode = 'T' | 'I' | 'M' | 'E';

export interface MyApp {
  id:        string;
  name:      string;
  vendor:    string;
  crit:      number;           // 1–10
  lifecycle: LifecycleCode;
  // ...
}

export interface MyData {
  APPLICATIONS: MyApp[];
  // ...
}

export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';
```

---

## 10. Häufige Fehler & Lösungen

| Fehler | Ursache | Lösung |
|---|---|---|
| `relApplicationToInterface` not in schema | Dieses Feld existiert nicht | Interface-FactSheets separat laden |
| GraphQL gibt `{ errors: [...] }` zurück, kein throw | SDK wirft keinen Error bei Server-Fehlern | Response auf `.errors`-Feld prüfen (siehe Abschnitt 3) |
| Upload abgelehnt | Gleiche Version wie vorheriger Upload | Version in `package.json` erhöhen |
| Filter-Callback bekommt leeren Array | `attributes` nicht vollständig oder fehlerhaftes FactSheetType | `attributes` genau wie GraphQL-Subquery schreiben |
| `displayName` fehlt / UUID wird angezeigt | Datenfeld nicht in `attributes` angefordert | `'displayName'` zu `facet.attributes` hinzufügen |
| Mock-Daten nicht sichtbar | `inject.ts` wird nicht importiert | In `main.tsx`: `if (import.meta.env.DEV) await import('./mock/inject')` |
| `lx is not defined` im Browser | SDK noch nicht geladen | Immer `await lx.init()` vor allem anderen |
| TS-Fehler bei GraphQL-Response | `executeGraphQL` gibt `unknown` zurück | Explizit casten: `const result = raw as PagedResult<T>` |

---

## 11. Business Capability als Gruppierungslogik

Häufiges Pattern: Apps nach ihrer Business Capability gruppieren, nur Top-Level (vor erstem `/`):

```typescript
// Alles vor dem ersten '/' extrahieren
function topLevelName(displayName: string): string {
  const idx = displayName.indexOf('/');
  return (idx === -1 ? displayName : displayName.substring(0, idx)).trim();
}

// Stabile ID daraus ableiten
function topLevelId(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

// Zugriff über:
const bcEdge = app.relApplicationToBusinessCapability?.edges[0];
if (bcEdge) {
  const topName = topLevelName(bcEdge.node.factSheet.displayName);
}
```

Fallback wenn keine BC-Zuweisung: nach Lifecycle-Phase gruppieren.

---

## 12. Checkliste: Neuen Report starten

- [ ] Projekt via LeanIX-CLI oder Template anlegen (oder manuell mit obiger `package.json`)
- [ ] `lxr.json` mit Workspace-Credentials in Root ablegen
- [ ] `src/types.ts` mit Datenmodell anlegen
- [ ] `src/api/graphql.ts` mit Queries + Transformer
- [ ] Mock in `src/mock/inject.ts` für lokales Entwickeln
- [ ] `lx.init()` → `lx.ready()` Grundstruktur in `App.tsx`
- [ ] Fehlerbehandlung mit vollständigem catch-Pattern
- [ ] `npx tsc --noEmit` grün
- [ ] Version setzen (z.B. `1.0.0`)
- [ ] `npm run upload`
