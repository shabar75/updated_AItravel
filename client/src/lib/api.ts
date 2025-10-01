/**
 * Get the API base URL for the current environment
 */
function getApiBaseUrl(): string {
  // Check for explicit API base URL from environment
  const envApiUrl = import.meta.env.VITE_API_BASE_URL;
  if (envApiUrl) {
    return envApiUrl.endsWith('/') ? envApiUrl.slice(0, -1) : envApiUrl;
  }
  
  // In development, use relative URLs
  if (import.meta.env.DEV) {
    return '';
  }
  
  // In production, use the current domain as fallback
  return window.location.origin;
}

/**
 * Utility function for making API requests
 */
export async function apiRequest(
  method: string,
  endpoint: string,
  body?: any
): Promise<Response> {
  const baseUrl = getApiBaseUrl();
  const fullUrl = endpoint.startsWith('/') ? `${baseUrl}${endpoint}` : `${baseUrl}/${endpoint}`;
  
  const response = await fetch(fullUrl, {
    method,
    headers: {
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(error || response.statusText);
  }

  return response;
}
