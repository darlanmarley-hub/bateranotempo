export function getEdgeFunctionUrl(name: string) {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base) throw new Error('VITE_SUPABASE_URL não configurada');
  return `${base}/functions/v1/${name}`;
}

export async function callEdgeFunction<T = any>(
  name: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: T }> {
  const response = await fetch(getEdgeFunctionUrl(name), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data: data as T };
}
