export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:54330/growai_test";
/** The disposable installation the browser tests start. Set E2E_PORT if something else uses this port. */
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3310);
export const E2E_ORIGIN = `http://localhost:${E2E_PORT}`;
