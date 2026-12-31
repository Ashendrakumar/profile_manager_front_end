/**
 * Axios API Service
 * Centralized API configuration with interceptors
 */

import axios, { AxiosError } from "axios";
import type {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL, STORAGE_KEYS, HTTP_STATUS, ROUTES } from "@/constants";
import { toastService } from "@/contexts";

/**
 * Custom error interface for API errors
 */
export interface ApiError {
  message: string;
  status?: number;
  data?: unknown;
}

/**
 * Create axios instance with base configuration
 */
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000, // 90 seconds
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Request Interceptor
 * Attaches authentication token to requests
 */
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Get auth token from localStorage
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

    // Attach token to request headers if it exists
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Log request in development
    if (import.meta.env.DEV) {
      console.log(
        `[API Request] ${config.method?.toUpperCase()} ${config.url}`,
        config,
      );
    }

    return config;
  },
  (error: AxiosError) => {
    // Handle request error
    console.error("[API Request Error]", error);
    return Promise.reject(error);
  },
);

// Auth endpoints that must never trigger a refresh-and-retry loop.
const AUTH_ENDPOINTS = [
  "/users/login",
  "/users/register",
  "/users/refresh",
  "/users/verify-otp",
  "/users/resend-otp",
  "/users/logout",
];

const isAuthEndpoint = (url?: string): boolean =>
  !!url && AUTH_ENDPOINTS.some((path) => url.includes(path));

const clearStoredAuth = () => {
  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.CHATBOT_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER_DATA);
  window.AppChat?.setToken(null);
};

/** Refresh the access token using the stored refresh token. Resolves to the new access token or null. */
const requestNewAccessToken = async (): Promise<string | null> => {
  const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  if (!refreshToken) return null;
  try {
    // Raw axios call so a failing refresh never re-enters the interceptors.
    const { data } = await axios.post<{
      accessToken?: string;
      refreshToken?: string;
      chatbotToken?: string;
      user?: unknown;
    }>(`${API_BASE_URL}/users/refresh`, { refreshToken });

    if (!data?.accessToken) return null;
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, data.accessToken);
    if (data.refreshToken) {
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
    }
    if (data.chatbotToken) {
      localStorage.setItem(STORAGE_KEYS.CHATBOT_TOKEN, data.chatbotToken);
      window.AppChat?.setToken(data.chatbotToken);
    }
    if (data.user) {
      localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));
    }
    return data.accessToken;
  } catch {
    return null;
  }
};

// Single-flight refresh: concurrent 401s share one refresh request.
let refreshInFlight: Promise<string | null> | null = null;

/**
 * Response Interceptor
 * Handles global error responses (401, 403, 500, etc.).
 * On a 401 it first tries to refresh the access token once, then retries the
 * original request; if that fails the session is cleared and the user is sent
 * to the login page.
 */
apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    // Log response in development
    if (import.meta.env.DEV) {
      console.log(
        `[API Response] ${response.config.method?.toUpperCase()} ${response.config.url}`,
        response,
      );
    }
    return response;
  },
  async (error: AxiosError) => {
    // Handle response error
    const status = error.response?.status;
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;
    let errorMessage =
      (error.response?.data as { message?: string })?.message || error.message;

    if (
      status === HTTP_STATUS.UNAUTHORIZED &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url) &&
      localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
    ) {
      originalRequest._retry = true;
      try {
        if (!refreshInFlight) {
          refreshInFlight = requestNewAccessToken().finally(() => {
            refreshInFlight = null;
          });
        }
        const newAccessToken = await refreshInFlight;
        if (newAccessToken) {
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          }
          return apiClient(originalRequest);
        }
      } catch {
        // fall through to the unauthorized handling below
      }
      errorMessage = "Session expired. Please login again.";
    }

    switch (status) {
      case HTTP_STATUS.UNAUTHORIZED:
        // Handle 401 Unauthorized - Token expired or invalid
        console.error("[API Error] Unauthorized - Token may be expired");

        // Clear stored tokens
        clearStoredAuth();

        // Redirect to login page
        // Only redirect if we're not already on the login page
        if (window.location.pathname !== ROUTES.LOGIN) {
          window.location.href = ROUTES.LOGIN;
        }
        break;

      case HTTP_STATUS.FORBIDDEN:
        // Handle 403 Forbidden
        console.error("[API Error] Forbidden - Insufficient permissions");
        toastService.error(
          "You do not have permission to perform this action.",
        );
        break;

      case HTTP_STATUS.NOT_FOUND:
        // Handle 404 Not Found
        console.error("[API Error] Resource not found");
        toastService.warning("The requested resource was not found.");
        break;

      case HTTP_STATUS.INTERNAL_SERVER_ERROR:
        // Handle 500 Internal Server Error
        console.error("[API Error] Internal server error");
        toastService.error(
          errorMessage || "Server error. Please try again later.",
        );
        break;

      case HTTP_STATUS.BAD_REQUEST:
        toastService.error(
          errorMessage || "Invalid request. Please check your input.",
        );
        break;

      case HTTP_STATUS.UNPROCESSABLE_ENTITY:
        toastService.error(
          errorMessage || "Validation error. Please check your input.",
        );
        break;

      case HTTP_STATUS.TOO_MANY_REQUESTS:
        toastService.warning("Too many requests. Please try again later.");
        break;

      default:
        if (!error.response) {
          // Network error (no response from server)
          toastService.error("Network error. Please check your connection.");
        } else {
          // Other HTTP errors
          toastService.error(
            errorMessage || "An error occurred. Please try again.",
          );
        }
        console.error("[API Error]", errorMessage);
    }
    // Create standardized error object
    const apiError: ApiError = {
      message: errorMessage,
      status,
      data: error?.response?.data,
    };

    return Promise.reject(apiError);
  },
);

/**
 * API Service Methods
 * Provides typed methods for HTTP operations
 */
const inFlight = new Map<string, Promise<any>>(); /// Map to track in-flight GET requests
export const apiService = {
  /**
   * GET request
   */

  get: <T = unknown>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    // Key on URL + query params so requests to the same path with different
    // params are NOT collapsed into one shared (wrong) response.
    const key = `${url}?${JSON.stringify(config?.params ?? {})}`;

    if (inFlight.has(key)) {
      return inFlight.get(key)!;
    }

    const request = apiClient
      .get<T>(url, config)
      .then((res) => res.data)
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, request);

    return request;
  },

  /**
   * POST request
   */
  post: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> => {
    return apiClient
      .post<T>(url, data, config)
      .then((response) => response.data);
  },

  /**
   * PUT request
   */
  put: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> => {
    return apiClient
      .put<T>(url, data, config)
      .then((response) => response.data);
  },

  /**
   * PATCH request
   */
  patch: <T = unknown>(
    url: string,
    data?: unknown,
    config?: AxiosRequestConfig,
  ): Promise<T> => {
    return apiClient
      .patch<T>(url, data, config)
      .then((response) => response.data);
  },

  /**
   * DELETE request
   */
  delete: <T = unknown>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<T> => {
    return apiClient.delete<T>(url, config).then((response) => response.data);
  },
};

// Export the axios instance for custom use cases
export default apiClient;
