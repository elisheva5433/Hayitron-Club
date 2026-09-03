import { useMemo, useState } from 'react';

export default function AdminRecordsPanel({
  tabs,
  records,
  activeTab,
  onTabChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'חיפוש',
  pageSize = 10,
  getRecordId,
  getRecordSearchText,
  renderSummary,
  renderDetails,
  emptyText = 'אין רשומות להצגה.',
}) {
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState(null);
  const normalizedSearch = String(searchValue || '').trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const tab = tabs.find((item) => item.id === activeTab);
      const matchesTab = tab?.match ? tab.match(record) : true;
      const searchText = String(getRecordSearchText?.(record) || '').toLowerCase();
      const matchesSearch = !normalizedSearch || searchText.includes(normalizedSearch);
      return matchesTab && matchesSearch;
    });
  }, [activeTab, getRecordSearchText, normalizedSearch, records, tabs]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRecords = filteredRecords.slice((safePage - 1) * pageSize, safePage * pageSize);

  function selectTab(tabId) {
    onTabChange(tabId);
    setPage(1);
    setExpandedId(null);
  }

  function updateSearch(value) {
    onSearchChange(value);
    setPage(1);
  }

  return (
    <div style={{ display: 'grid', gap: '0.9rem' }}>
      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeTab === tab.id ? 'btn-teal' : 'btn-ghost'}
            style={{ marginTop: 0, fontSize: '0.85rem' }}
            onClick={() => selectTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <input
        value={searchValue}
        onChange={(event) => updateSearch(event.target.value)}
        placeholder={searchPlaceholder}
        style={{ maxWidth: 360 }}
      />

      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {visibleRecords.length ? visibleRecords.map((record) => {
          const id = getRecordId(record);
          const isExpanded = expandedId === id;
          return (
            <div key={id} className="tile">
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : id)}
                style={{
                  width: '100%',
                  border: 0,
                  background: 'transparent',
                  padding: 0,
                  textAlign: 'inherit',
                  color: 'inherit',
                  cursor: 'pointer',
                }}
              >
                {renderSummary(record, { isExpanded })}
              </button>
              {isExpanded ? <div style={{ marginTop: '0.85rem' }}>{renderDetails(record)}</div> : null}
            </div>
          );
        }) : <div style={{ color: 'var(--ink-soft)' }}>{emptyText}</div>}
      </div>

      {filteredRecords.length > pageSize ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--ink-soft)' }}>
            עמוד {safePage} מתוך {totalPages} · {filteredRecords.length} רשומות
          </span>
          <div style={{ display: 'flex', gap: '0.4rem' }}>
            <button
              className="btn-ghost"
              type="button"
              style={{ marginTop: 0, fontSize: '0.82rem' }}
              disabled={safePage <= 1}
              onClick={(event) => {
                event.currentTarget.blur();
                setPage((current) => Math.max(1, current - 1));
              }}
            >הקודם</button>
            <button
              className="btn-ghost"
              type="button"
              style={{ marginTop: 0, fontSize: '0.82rem' }}
              disabled={safePage >= totalPages}
              onClick={(event) => {
                event.currentTarget.blur();
                setPage((current) => Math.min(totalPages, current + 1));
              }}
            >הבא</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
