import type { State } from "../app/model";
async function request<T>(path: string, body?: FormData): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body ? { method: "POST", body } : { cache: "no-store" },
  );
  if (!res.ok) throw Error("Schoolar request failed");
  return res.json();
}
export async function loadState(): Promise<State> {
  // Next statically generates a public shell. Fetch private state only in the browser.
  if (typeof window === "undefined")
    return {
      serverTime: 0,
      user: null,
      favorites: [],
      lessons: [],
      exams: [],
      applications: [],
      tutors: [],
    };
  return request<State>("state");
}
export const busySlots = (id: number) => request<number[]>("slots?id=" + id);
export const act = (form: FormData) =>
  request<{ error?: string; state?: State }>("act", form);
