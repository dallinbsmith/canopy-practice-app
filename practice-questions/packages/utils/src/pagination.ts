export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const normalizePaginationParams = (params: {
  page?: number;
  pageSize?: number;
}): PaginationParams => {
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, params.pageSize || DEFAULT_PAGE_SIZE));

  return { page, pageSize };
};

export const calculateOffset = (page: number, pageSize: number): number => {
  return (page - 1) * pageSize;
};

export const createPaginatedResult = <T>(
  data: T[],
  totalItems: number,
  params: PaginationParams
): PaginatedResult<T> => {
  const totalPages = Math.ceil(totalItems / params.pageSize);

  return {
    data,
    pagination: {
      page: params.page,
      pageSize: params.pageSize,
      totalItems,
      totalPages,
      hasNextPage: params.page < totalPages,
      hasPreviousPage: params.page > 1,
    },
  };
};

export interface CursorPaginationParams {
  cursor?: string;
  limit: number;
  direction?: 'forward' | 'backward';
}

export interface CursorPaginatedResult<T> {
  data: T[];
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    startCursor?: string;
    endCursor?: string;
  };
}

export const DEFAULT_CURSOR_LIMIT = 20;
export const MAX_CURSOR_LIMIT = 100;

export const normalizeCursorParams = (params: {
  cursor?: string;
  limit?: number;
  direction?: 'forward' | 'backward';
}): CursorPaginationParams => {
  return {
    cursor: params.cursor,
    limit: Math.min(MAX_CURSOR_LIMIT, Math.max(1, params.limit || DEFAULT_CURSOR_LIMIT)),
    direction: params.direction || 'forward',
  };
};

export const encodeCursor = (id: string, timestamp: Date): string => {
  const data = JSON.stringify({ id, ts: timestamp.toISOString() });
  return Buffer.from(data).toString('base64');
};

export const decodeCursor = (cursor: string): { id: string; timestamp: Date } | null => {
  try {
    const data = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
    return {
      id: data.id,
      timestamp: new Date(data.ts),
    };
  } catch {
    return null;
  }
};
