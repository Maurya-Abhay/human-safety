import type { Instrumentation } from "next";

/**
 * Errors that escape a route (rendering failures, crashes outside the route wrapper) are reported through the same
 * structured logger as handled errors, so one search in the hosting logs finds everything: `"level":"error"`.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const { logServerError } = await import("@/lib/diagnostics");
  logServerError("render", error, { path: request.path.split("?")[0], method: request.method, routeType: context.routeType });
};
