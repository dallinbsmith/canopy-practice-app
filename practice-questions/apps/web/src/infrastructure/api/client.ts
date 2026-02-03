import axios from 'axios';

export const api = axios.create({
  baseURL: '',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const tokens = localStorage.getItem('canopy_tokens');
        if (tokens) {
          const { refreshToken } = JSON.parse(tokens);
          const { data } = await axios.post('/api/auth/refresh', { refreshToken });

          localStorage.setItem('canopy_tokens', JSON.stringify(data.tokens));
          setAuthToken(data.tokens.accessToken);

          originalRequest.headers['Authorization'] = `Bearer ${data.tokens.accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('canopy_tokens');
        setAuthToken(null);
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export type ApiError = {
  code: string;
  message: string;
  details?: Record<string, unknown>;
};

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error?.message || error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
};
