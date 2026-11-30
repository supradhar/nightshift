/**
 * Offset & keyset pagination helpers and RFC-8288 Link header formatter.
 */

export interface OffsetPageMeta {
  page: number;
  perPage: number;
  totalItems: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export interface OffsetPage<T> {
  items: T[];
  meta: OffsetPageMeta;
}

export function paginateArray<T>(items: T[], page = 1, perPage = 25): OffsetPage<T> {
  const safePerPage = Math.max(1, Math.min(200, Math.floor(perPage)));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePerPage));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const start = (safePage - 1) * safePerPage;

  return {
    items: items.slice(start, start + safePerPage),
    meta: {
      page: safePage,
      perPage: safePerPage,
      totalItems,
      totalPages,
      hasPrev: safePage > 1,
      hasNext: safePage < totalPages,
    },
  };
}

export function buildPaginationLinkHeader(baseUrl: string, meta: OffsetPageMeta): string {
  const links: string[] = [];
  const makeLink = (p: number, rel: string) => {
    const url = new URL(baseUrl);
    url.searchParams.set("page", String(p));
    url.searchParams.set("perPage", String(meta.perPage));
    return `<${url.toString()}>; rel="${rel}"`;
  };

  if (meta.hasPrev) {
    links.push(makeLink(1, "first"));
    links.push(makeLink(meta.page - 1, "prev"));
  }
  if (meta.hasNext) {
    links.push(makeLink(meta.page + 1, "next"));
    links.push(makeLink(meta.totalPages, "last"));
  }
  return links.join(", ");
}

export function keysetPaginate<T>(
  sortedItems: T[],
  getKey: (item: T) => string,
  afterKey?: string,
  limit = 25,
): { items: T[]; nextCursor: string | null; hasMore: boolean } {
  const safeLimit = Math.max(1, Math.min(200, limit));
  let startIndex = 0;
  if (afterKey) {
    const idx = sortedItems.findIndex((item) => getKey(item) === afterKey);
    if (idx >= 0) startIndex = idx + 1;
  }
  const slice = sortedItems.slice(startIndex, startIndex + safeLimit);
  const hasMore = startIndex + slice.length < sortedItems.length;
  const last = slice[slice.length - 1];
  return {
    items: slice,
    nextCursor: hasMore && last ? getKey(last) : null,
    hasMore,
  };
}
