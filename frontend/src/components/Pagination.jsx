export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages, total, limit } = pagination;

  // Which rows this page is showing, e.g. "11-20 of 43"
  const firstRow = (page - 1) * (limit || 10) + 1;
  const lastRow = Math.min(page * (limit || 10), total);

  const buttonClass =
    "px-3 py-2 text-sm font-medium text-gray-600 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-6 mt-4 rounded-b-xl">
      <p className="text-sm text-gray-600">
        Showing <span className="font-semibold text-gray-900">{firstRow}</span>–
        <span className="font-semibold text-gray-900">{lastRow}</span> of{" "}
        <span className="font-semibold text-gray-900">{total}</span>
      </p>

      <nav className="inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
        <button
          onClick={() => onPageChange(page - 1)}
          disabled={page === 1}
          className={`${buttonClass} rounded-l-md`}
        >
          Previous
        </button>

        <span className="px-4 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300">
          {page} / {totalPages}
        </span>

        <button
          onClick={() => onPageChange(page + 1)}
          disabled={page === totalPages}
          className={`${buttonClass} rounded-r-md`}
        >
          Next
        </button>
      </nav>
    </div>
  );
}
