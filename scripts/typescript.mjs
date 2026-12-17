import { API } from "typescript/sync";

// Share one native compiler process across the scripts imported by each CLI.
export const api = new API();
process.once("beforeExit", () => api.close());
