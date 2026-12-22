/**
 * What the user sees when our proxy has no orbits to give: also why CelesTrak refused and when
 * the proxy will ask again. Without it every cause looks like the same HTTP 502.
 */
export async function orbitDownloadError(res: Response, what: string): Promise<Error> {
  const body: unknown = await res.json().catch(() => null);
  const reason =
    typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string'
      ? `, ${body.error}`
      : '';
  let message = `Nie udało się pobrać ${what} z CelesTrak (HTTP ${res.status}${reason}).`;
  const waitSec = Number(res.headers.get('Retry-After'));
  if (waitSec > 0) {
    const time = new Date(Date.now() + waitSec * 1000).toLocaleTimeString('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
    });
    message += ` Serwer zapyta ponownie po ${time}.`;
  }
  return new Error(message);
}
