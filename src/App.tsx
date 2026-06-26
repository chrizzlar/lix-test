import { useEffect, useState } from 'react';
import { lx } from '@leanix/reporting';
import type { FactSheet, LoadStatus } from './types';
import { StatCard } from './components/StatCard';

export default function App() {
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);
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

      // Production: native LeanIX filter bar — delivers filtered Applications via callback.
      // facetFiltersChangedCallback fires first so we can show a refresh indicator
      // without hiding existing data behind a full-page loader.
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
              setIsRefreshing(true);
              setError(null);
            },
            callback: (data: unknown) => {
              try {
                setFactSheets(data as FactSheet[]);
                setStatus('success');
                setIsRefreshing(false);
              } catch (err) {
                setError(formatError(err));
                setStatus('error');
                setIsRefreshing(false);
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
      <div className="stat-grid">
        <StatCard
          label="Filtered Applications"
          value={factSheets.length}
          isLoading={isRefreshing}
        />
      </div>

      <ul className="fs-list">
        {factSheets.map(fs => (
          <li key={fs.id} className="fs-item">
            <span className="fs-name">{fs.displayName}</span>
            {fs.lifecycle?.phases[0] && (
              <span className={`fs-badge fs-badge--${fs.lifecycle.phases[0].phase}`}>
                {fs.lifecycle.phases[0].phase}
              </span>
            )}
          </li>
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
