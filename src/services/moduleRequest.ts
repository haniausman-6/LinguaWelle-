/** A bounded request prevents an unavailable tutor from leaving controls disabled indefinitely. */
export async function fetchLearning(input: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(input, { ...init, signal: init.signal || controller.signal });
    if (!response.ok) {
      const data = await response.clone().json().catch(() => ({}));
      const detail = typeof data.error === 'string' ? data.error : '';
      if (/key|configured|quota|rate.?limit|unavailable/i.test(detail) || response.status === 503) {
        throw new Error('The AI tutor is temporarily unavailable. Your saved work is safe. You can keep using the existing lessons and try again later.');
      }
      throw new Error('We could not load this activity. Your current work is safe; please try again.');
    }
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new Error('This activity is unavailable right now. Please try again later.');
    }
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('The tutor is taking longer than expected. Please try again; your work has been kept.');
    }
    if (error instanceof TypeError) {
      throw new Error('You seem to be offline. Check your connection and try again.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}
