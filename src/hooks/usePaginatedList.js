import { useCallback, useRef, useState } from 'react';

// Generic offset-based pagination for admin list views, including ones split across
// status/tab filters (e.g. purchase-group tabs, forum queue status). `fetchPage` receives
// { filters, limit, offset } and must resolve to { items, total }. Calling `load(filters)`
// replaces the current filters and reloads page 1; `loadMore()` appends the next page using
// the same filters.
export function usePaginatedList({ fetchPage, pageSize, initialFilters = {}, onError }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const filtersRef = useRef(initialFilters);

  const load = useCallback(async (filters = filtersRef.current) => {
    filtersRef.current = filters;
    try {
      const data = await fetchPage({ filters, limit: pageSize, offset: 0 });
      setItems(data.items || []);
      setTotal(data.total || 0);
      setOffset((data.items || []).length);
    } catch (err) {
      onError?.(err.message);
    }
  }, [fetchPage, pageSize, onError]);

  const loadMore = useCallback(async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchPage({ filters: filtersRef.current, limit: pageSize, offset });
      setItems((current) => [...current, ...(data.items || [])]);
      setOffset((current) => current + (data.items || []).length);
      setTotal(data.total || 0);
    } catch (err) {
      onError?.(err.message);
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, pageSize, offset, onError]);

  return { items, setItems, total, offset, loadingMore, load, loadMore };
}
