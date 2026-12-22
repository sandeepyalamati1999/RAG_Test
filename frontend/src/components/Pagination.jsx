export default function Pagination({ pagination, onPageChange, disabled }) {
  const { page, totalPages, total } = pagination;
  return (
    <div className="pagination">
      <span className="muted">
        {total} request{total === 1 ? '' : 's'} · page {page} of {totalPages}
      </span>
      <div className="pagination-buttons">
        <button type="button" className="btn btn-secondary btn-sm" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}>
          ← Previous
        </button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next →
        </button>
      </div>
    </div>
  );
}
