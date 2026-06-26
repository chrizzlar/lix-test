import { useEffect, useState } from 'react';
import { lx } from '@leanix/reporting';
import type { FactSheet, LoadStatus } from './types';

export default function App() {
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [factSheets, setFactSheets] = useState<FactSheet[]>([]);

  useEffect(() => {
    lx.init().then(() => {
      // DEV: mock data injected by src/mock/inject.ts via window.__MOCK_FACT_SHEETS__
      const mockData = (window as unknown as Record<string, unknown>)
        .__MOCK_FACT_SHEETS__ as FactSheet[] | undefined;

      if (mockData) {
        setFactSheets(mockData);
        setStatus('success');
        lx.ready({});
        return;
      }

      // Production: native LeanIX facet filter bar delivers filtered data via callback
      lx.ready({
        facets: [
          {
            key: 'main',
            fixedFactSheetType: 'Application',
            attributes: [
              'displayName',
              'lifecycle { phases { phase startDate } }',
              'tags { name }',
            ],
            facetFiltersChangedCallback: () => {
              setStatus('loading');
              setError(null);
            },
            callback: (data: unknown) => {
              try {
                setFactSheets(data as FactSheet[]);
                setStatus('success');
              } catch (err) {
                setError(formatError(err));
                setStatus('error');
              }
            },
          },
        ],
      });
    });
  }, []);

  if (status === 'loading') {
    return <div className="lx-state">Loading…</div>;
  }

  if (status === 'error') {
    return (
      <div className="lx-state lx-error">
        <strong>Error:&nbsp;</strong>
        {error}
      </div>
    );
  }

  return (
    <div className="lx-report">
      <h1>LeanIX Report Foundation</h1>
      <p>{factSheets.length} Application(s)</p>
      <ul>
        {factSheets.map(fs => (
          <li key={fs.id}>{fs.displayName}</li>
        ))}
      </ul>
    </div>
  );
}

function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  if (Array.isArray(err))
    return (err as Array<{ message?: string }>)
      .map(e => e?.message ?? JSON.stringify(e))
      .join('; ');
  if (err && typeof err === 'object') {
    const o = err as Record<string, unknown>;
    if (Array.isArray(o['errors']))
      return (o['errors'] as Array<{ message?: string }>)
        .map(e => e?.message ?? JSON.stringify(e))
        .join('; ');
    return JSON.stringify(err);
  }
  return 'Unknown error';
}
