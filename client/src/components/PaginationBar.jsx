import { Pagination } from 'react-bootstrap';

export default function PaginationBar({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, total } = pagination;
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);

  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }

  return (
    <div className="d-flex flex-wrap justify-content-between align-items-center px-3 py-2 border-top bg-light bg-opacity-50 gap-2">
      <small className="text-secondary">
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total record
        {total === 1 ? '' : 's'})
      </small>
      <Pagination size="sm" className="mb-0">
        <Pagination.Prev disabled={page <= 1} onClick={() => onPageChange(page - 1)} />
        {pages.map((num) => (
          <Pagination.Item key={num} active={num === page} onClick={() => onPageChange(num)}>
            {num}
          </Pagination.Item>
        ))}
        <Pagination.Next disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} />
      </Pagination>
    </div>
  );
}
