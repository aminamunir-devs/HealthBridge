// Biggest page a client is allowed to ask for. Without a cap, someone can
// send ?limit=999999 and pull the whole collection in one request.
export const MAX_LIMIT = 100;

/**
 * Reads page/limit from the query string and works out how many documents
 * to skip. Used by every list endpoint so they all behave the same way.
 */
export const getPagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);

  const requestedLimit = parseInt(query.limit, 10) || 10;
  const limit = Math.min(MAX_LIMIT, Math.max(1, requestedLimit));

  return { page, limit, skip: (page - 1) * limit };
};

/**
 * The pagination object we send back to the frontend.
 */
export const buildPaginationMeta = (total, page, limit) => ({
  total,
  page,
  limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
