export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: unknown) {
    super(message);
  }
}
export const notFound = (what = "Record") => new ApiError(404, `${what} not found`, "not_found");
export const forbidden = (message = "You do not have permission to do that") => new ApiError(403, message, "forbidden");
/** An integration that needs owner-supplied credentials. Never replaced by fake output. */
export const notConfigured = (what: string) =>
  new ApiError(503, `${what} is not configured on this server yet.`, "not_configured");
