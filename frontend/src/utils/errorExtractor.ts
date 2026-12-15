import axios from 'axios';

interface ProblemDetailsPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[] | string>;
  message?: string;
}

/**
 * Extracts a user-friendly error message from backend error responses.
 * Supports:
 * 1. { message: string } (AuthController errors, 401 invalid credentials, 409 duplicate email)
 * 2. Problem Details: { title, detail, status } (ApiException, database errors)
 * 3. ASP.NET validation errors: { errors: Record<string, string[]> }
 * 4. Network errors where no server response exists
 */
export function extractErrorMessage(error: unknown): string {
  const fallbackMessage = 'An unexpected error occurred. Please try again.';

  if (!error) {
    return fallbackMessage;
  }

  // 1. Handle Axios response errors
  if (axios.isAxiosError(error)) {
    if (error.response?.data) {
      const data = error.response.data as ProblemDetailsPayload;

      // 1.1 Check for ASP.NET model validation errors dictionary: { errors: { Field: ["error message"] } }
      if (data.errors && typeof data.errors === 'object') {
        const errorEntries = Object.values(data.errors);
        for (const entry of errorEntries) {
          if (Array.isArray(entry) && entry.length > 0 && typeof entry[0] === 'string') {
            return entry[0];
          }
          if (typeof entry === 'string' && entry.trim().length > 0) {
            return entry;
          }
        }
      }

      // 1.2 Check for AuthController raw JSON: { message: "..." }
      if (typeof data.message === 'string' && data.message.trim().length > 0) {
        return data.message.trim();
      }

      // 1.3 Check for RFC 7807 ProblemDetails: { detail: "..." }
      if (typeof data.detail === 'string' && data.detail.trim().length > 0) {
        return data.detail.trim();
      }

      // 1.4 Check for ProblemDetails title (if not generic validation container)
      if (
        typeof data.title === 'string' &&
        data.title.trim().length > 0 &&
        !data.title.toLowerCase().includes('validation errors occurred')
      ) {
        return data.title.trim();
      }

      // 1.5 Check if body is a plain text string
      if (typeof data === 'string' && (data as string).trim().length > 0) {
        return (data as string).trim();
      }
    }

    // 1.6 HTTP Status code fallback messages if response body didn't contain explicit text
    if (error.response?.status) {
      switch (error.response.status) {
        case 400:
          return 'Invalid request. Please check the entered information.';
        case 401:
          return 'Invalid email or password.';
        case 403:
          return 'You do not have permission to access this resource.';
        case 404:
          return 'The requested resource was not found.';
        case 409:
          return 'A conflict occurred. The record or identifier already exists.';
        case 423:
          return 'Your account is temporarily locked due to too many failed login attempts. Please try again later.';
        case 429:
          return 'Too many requests. Please wait a minute before trying again.';
        case 500:
          return 'The server encountered an error. Please try again later.';
        default:
          return `Request failed with status ${error.response.status}.`;
      }
    }

    // 1.7 Network errors (request sent but no response received)
    if (error.request) {
      return 'Unable to connect to the server. Please check your network connection.';
    }

    // 1.8 Client-side Axios configuration error
    if (error.message === 'Network Error') {
      return 'Unable to connect to the server. Please check your network connection.';
    }
    if (typeof error.message === 'string' && error.message.trim().length > 0) {
      return error.message;
    }
  }

  // 2. Standard Error objects
  if (error instanceof Error) {
    if (error.message && error.message !== 'Network Error') {
      return error.message;
    }
    return 'Unable to connect to the server. Please check your network connection.';
  }

  // 3. String errors
  if (typeof error === 'string' && error.trim().length > 0) {
    return error.trim();
  }

  return fallbackMessage;
}
