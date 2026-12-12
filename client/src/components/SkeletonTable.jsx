export default function SkeletonTable({ rows = 5, columns = 5 }) {
  return (
    <div className="p-3">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="d-flex gap-3 py-2 border-bottom border-light align-items-center"
        >
          {Array.from({ length: columns }).map((__, colIdx) => (
            <div
              key={colIdx}
              className="cc-skeleton-line flex-grow-1"
              style={{ maxWidth: colIdx === 0 ? '140px' : undefined }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
