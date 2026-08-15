// Simple fetch with retries and exponential backoff
export async function fetchWithRetry(url, options = {}, {
  retries = 3,
  baseDelayMs = 500,
  maxDelayMs = 4000,
  factor = 2,
  shouldRetry = (res, err) => {
    if (err) return true;
    if (!res) return true;
    // Retry on 5xx and network errors
    return res.status >= 500 || res.status === 408 || res.status === 429;
  }
} = {}) {
  let attempt = 0;
  let lastError;
  while (attempt <= retries) {
    try {
      const res = await fetch(url, options);
      if (!shouldRetry(res, null)) return res;
      if (attempt === retries) return res;
    } catch (e) {
      lastError = e;
      if (attempt === retries) throw e;
    }

    const delay = Math.min(baseDelayMs * Math.pow(factor, attempt), maxDelayMs);
    await new Promise(r => setTimeout(r, delay));
    attempt += 1;
  }
  if (lastError) throw lastError;
  // Fallback (should not reach here)
  return fetch(url, options);
}


