import type { FactSheet } from '../types';

const MOCK_DATA: FactSheet[] = [
  {
    id: 'mock-app-1',
    displayName: 'Mock Application 1',
    lifecycle: { phases: [{ phase: 'active', startDate: '2023-01-01' }] },
    tags: [{ name: 'core' }],
  },
  {
    id: 'mock-app-2',
    displayName: 'Mock Application 2',
    lifecycle: { phases: [{ phase: 'plan' }] },
    tags: [],
  },
  {
    id: 'mock-app-3',
    displayName: 'Mock Application 3',
    lifecycle: { phases: [{ phase: 'phaseOut' }] },
    tags: [{ name: 'legacy' }],
  },
];

// Replace the real SDK with a no-op so local dev works without LeanIX context
(window as unknown as Record<string, unknown>).lx = {
  init: () => Promise.resolve(),
  ready: () => {},
  executeGraphQL: async (_query: string, _variables?: string) =>
    Promise.resolve({
      allFactSheets: {
        pageInfo: { hasNextPage: false, endCursor: '' },
        edges: MOCK_DATA.map(node => ({ node })),
      },
    }),
  getCurrentConfig: () => ({}),
  publishConfig: async () => {},
};

(window as unknown as Record<string, unknown>).__MOCK_FACT_SHEETS__ = MOCK_DATA;
