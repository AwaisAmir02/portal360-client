export type ApiSuccessEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

export function unwrapApiData<T>(body: ApiSuccessEnvelope<T>): T {
  if (body && body.data !== undefined) {
    return body.data as T;
  }
  throw new Error("Invalid API response: missing data");
}
