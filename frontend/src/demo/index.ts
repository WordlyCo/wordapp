/** The website's demo. The phone apps don't have one; see index.web.ts. */
export type Demo = {
  isOn: () => boolean;
  start: () => void;
  stop: () => void;
  /** Answers like the server would, without leaving the browser. */
  fetch: (path: string, options?: RequestInit) => Promise<Response>;
};

export const demo: Demo | null = null as Demo | null;
