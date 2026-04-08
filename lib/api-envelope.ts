export type ApiSuccessEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

/** Prefer inferring `T` from `ApiSuccessEnvelope<T>`; use `unwrapApiData<YourType>(x)` when `x` is `unknown`. */
export function unwrapApiData<T>(body: ApiSuccessEnvelope<T>): T;
export function unwrapApiData<T>(body: unknown): T;
export function unwrapApiData<T>(body: ApiSuccessEnvelope<T> | unknown): T {
  const envelope = body as ApiSuccessEnvelope<T>;
  if (envelope && envelope.data !== undefined) {
    return envelope.data as T;
  }
  throw new Error("Invalid API response: missing data");
}
