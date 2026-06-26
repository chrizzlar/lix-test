import { lx } from '@leanix/reporting';
import type { FactSheet, PagedResult } from '../types';

const FACT_SHEETS_QUERY = /* GraphQL */ `
  query FactSheets($after: String) {
    allFactSheets(
      first: 100
      after: $after
      filter: {
        facetFilters: [
          { facetKey: "FactSheetTypes", operator: OR, keys: ["Application"] }
        ]
      }
    ) {
      pageInfo { hasNextPage endCursor }
      edges {
        node {
          id
          displayName
          lifecycle { phases { phase startDate } }
          tags { name }
        }
      }
    }
  }
`;

export async function fetchAllFactSheets(): Promise<FactSheet[]> {
  const all: FactSheet[] = [];
  let cursor: string | null = null;

  do {
    const raw = await lx.executeGraphQL(
      FACT_SHEETS_QUERY,
      cursor ? JSON.stringify({ after: cursor }) : undefined,
    );

    if (raw && typeof raw === 'object' && Array.isArray((raw as Record<string, unknown>)['errors'])) {
      const errs = (raw as Record<string, unknown[]>)['errors'] as Array<{ message?: string }>;
      throw new Error(errs.map(e => e?.message ?? JSON.stringify(e)).join('; '));
    }

    const result = raw as PagedResult<FactSheet>;
    const { edges, pageInfo } = result.allFactSheets;
    all.push(...edges.map(e => e.node));
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor !== null);

  return all;
}
