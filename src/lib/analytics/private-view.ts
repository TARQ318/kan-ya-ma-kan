/**
 * What the visitor counter and speed report may send: the page only. Search words and tokens in
 * the address stay on the device, and the admin panel is not counted (it is the owner, not a reader).
 */
export function privateView<T extends { url: string }>(event: T): T | null {
  const url = new URL(event.url);
  if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return null;
  return { ...event, url: url.origin + url.pathname };
}
