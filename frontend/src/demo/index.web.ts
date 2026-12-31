import type { Demo } from "./index";

/** Kept for this tab only, so a reload stays in the demo. */
const KEY = "demo";

let server: Promise<typeof import("./server")> | null = null;

export const demo: Demo | null = {
  isOn: () => sessionStorage.getItem(KEY) !== null,
  start: () => sessionStorage.setItem(KEY, "on"),
  stop: () => {
    sessionStorage.removeItem(KEY);
    // The next demo starts from the same sample progress.
    server?.then(({ reset }) => reset(), () => {});
  },
  fetch: async (path, options) => {
    // Loaded only when someone tries the demo.
    server ??= import("./server");
    return (await server).answer(path, options);
  },
};
