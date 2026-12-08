export type AdminSearchParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] || "" : value || "";
}

export function parseAdminPage(value: string | string[] | undefined) {
  const parsed = Number(firstParam(value));
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 100000) : 1;
}

export function parseAdminPageSize(value: string | string[] | undefined) {
  const parsed = Number(firstParam(value));
  return [10, 25, 50, 100].includes(parsed) ? parsed : 25;
}

export function parseAdminSearch(value: string | string[] | undefined) {
  return firstParam(value).trim().slice(0, 100);
}

export function parseAdminDate(value: string | string[] | undefined) {
  const candidate = firstParam(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(candidate)) return null;
  const parsed = new Date(`${candidate}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === candidate
    ? candidate
    : null;
}

export function buildAdminHref(
  pathname: string,
  filters: Record<string, string | number | null>,
  page: number,
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) {
    if (value !== null && !(typeof value === "string" && value === "")) {
      query.set(key, String(value));
    }
  }
  const serialized = query.toString();
  return serialized ? `${pathname}?${serialized}` : pathname;
}
