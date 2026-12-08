
import { getAccessToken } from './authStorage';

const API_BASE_URL = import.meta.env.VITE_API_URL;

export class ApiError extends Error {
  status: number;
  code?: string;
  data: any;

  constructor(
    message: string,
    status: number,
    data: any
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = data?.code;
    this.data = data;
  }
}

function getErrorMessage(data: any): string {
  if (!data) {
    return 'The server returned an unexpected response. Please try again.';
  }

  if (data.errors) {
    const validationMessages = Object.entries(data.errors)
      .flatMap(([field, messages]) => {
        if (Array.isArray(messages)) {
          return messages.map(
            (message) => `${field}: ${message}`
          );
        }

        return [`${field}: ${String(messages)}`];
      });

    if (validationMessages.length > 0) {
      return validationMessages.join('\n');
    }
  }

  return (
    data.message ||
    data.detail ||
    data.title ||
    data.error ||
    'Something went wrong. Please try again.'
  );
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to connect to the server. Please check your internet connection.'
    );
  }

  const responseText = await response.text();

  let data: any = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      data = {
        message: responseText,
      };
    }
  }

  if (!response.ok) {
    console.error('API Error:', {
      endpoint,
      status: response.status,
      statusText: response.statusText,
      response: data,
    });

    throw new ApiError(
      getErrorMessage(data),
      response.status,
      data
    );
  }

  return data as T;
}
