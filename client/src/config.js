const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    return envUrl;
  }

  // Fallback to localhost during local dev
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return 'http://localhost:5000';
  }

  return window.location.origin;
};

export const API_URL = getApiUrl();
console.log('SpendWise active API endpoint:', API_URL);
