// A room, tenant or bill can be embedded in the other detail views and in dashboard totals.
const resources = new Set(['archive', 'room', 'rooms', 'tenant', 'tenants', 'invoice', 'invoices']);
export function invalidateWorkspace(client) {
  return client.invalidateQueries({
    predicate: ({ queryKey: [key] }) => resources.has(key) || String(key).startsWith('dashboard-'),
  });
}
