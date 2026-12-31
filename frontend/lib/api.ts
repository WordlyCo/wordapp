import { demo } from "@/src/demo";
import { getAccessToken } from "./session";

export const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** Call our backend as the signed-in user. */
export const authFetch = async (
  path: string,
  options: RequestInit = {}
): Promise<Response> => {
  if (demo?.isOn()) return demo.fetch(path, options);
  const send = async (forceNewToken: boolean) => {
    const token = await getAccessToken(forceNewToken);
    if (!token) throw new Error("Please sign in again.");
    return fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
        Authorization: `Bearer ${token}`,
      },
    });
  };

  const response = await send(false);
  // The server may refuse a token we think is fine, so try once with a new one.
  return response.status === 401 ? send(true) : response;
};

/** The backend stores photos as a path under its own address. */
export const photoUrl = (path?: string | null) =>
  path ? `${API_URL}/${path}` : undefined;

const CONNECTION_PROBLEM = "Couldn't connect. Please try again.";

export type ApiResult<T> =
  | { data: T; error: null }
  | { data: null; error: string };

/** Call a game endpoint. Any error is a message that's fine to show. */
export const callApi = async <T>(
  path: string,
  method: "GET" | "POST" | "DELETE" = "GET",
  body?: object
): Promise<ApiResult<T>> => {
  try {
    const response = await authFetch(path, {
      method,
      body: body && JSON.stringify(body),
    });
    const reply = await response.json();
    return reply.success
      ? { data: reply.payload as T, error: null }
      : { data: null, error: reply.message ?? CONNECTION_PROBLEM };
  } catch {
    return { data: null, error: CONNECTION_PROBLEM };
  }
};
