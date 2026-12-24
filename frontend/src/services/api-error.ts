export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof TypeError) return "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.";
  return error instanceof Error ? error.message : fallback;
}
