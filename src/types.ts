export type LoadStatus = 'idle' | 'loading' | 'success' | 'error';

export type LifecycleCode = 'T' | 'I' | 'M' | 'E';

export interface FactSheet {
  id: string;
  displayName: string;
  lifecycle?: {
    phases: Array<{ phase: string; startDate?: string }>;
  };
  tags?: Array<{ name: string }>;
}

export interface PagedResult<T> {
  allFactSheets: {
    pageInfo: {
      hasNextPage: boolean;
      endCursor: string;
    };
    edges: Array<{ node: T }>;
  };
}
