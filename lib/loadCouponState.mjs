// Retry only this read-only request. Never automatically resubmit entries or payments.
export async function loadCouponState({ fetchImpl = fetch, timeoutMs = 12000 } = {}) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('The coupon request timed out. Please try again.'));
          controller.abort();
        }, timeoutMs);
      });
      return await Promise.race([
        (async () => {
          const response = await fetchImpl('/api/state', { cache: 'no-store', signal: controller.signal });
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || `State load failed (${response.status})`);
          if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid coupon response.');
          return data;
        })(),
        timeout,
      ]);
    } catch (error) {
      if (attempt === 1) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
