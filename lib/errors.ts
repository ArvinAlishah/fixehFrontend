export const DEFAULT_ERROR_MESSAGE = "خطایی رخ داد. لطفاً دوباره تلاش کنید.";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

type ProblemBody = { title?: string; code?: string };

export async function readApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as ProblemBody | null;
  return new ApiError(response.status, body?.title || DEFAULT_ERROR_MESSAGE, body?.code);
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : DEFAULT_ERROR_MESSAGE;
}
