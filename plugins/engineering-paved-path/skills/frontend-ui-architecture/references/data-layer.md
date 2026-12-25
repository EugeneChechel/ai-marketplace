# Data layer: request module → hooks → helpers → component

```
component               render and events
   │ calls
lib/hooks/<domain>.ts   queries, mutations, polling, key factory, invalidation
   │ calls
lib/api.ts              transport, authentication, error normalization
   │ HTTP
backend                 business rules, authorization, persistence
```

The examples use TanStack Query. With another cache, keep the same ownership.

## Key factory (D2)

```ts
// lib/hooks/orders.ts
export const orderKeys = {
  all: ["orders"] as const,
  list: (filter: OrderFilter) => [...orderKeys.all, "list", filter] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

export function useOrder(id: string) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: () => api.get<Order>(`/orders/${encodeURIComponent(id)}`),
  });
}
```

Keys share a prefix, so `orderKeys.all` invalidates everything in the domain.

## Invalidation belongs to mutations (D3)

```tsx
// ❌ a component that reaches into the cache with a handwritten key
const qc = useQueryClient();
await cancelOrder(id);
qc.invalidateQueries({ queryKey: ["orders"] });
```

```ts
// ✅ the hook owns it
export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<Order>(`/orders/${encodeURIComponent(id)}/cancel`),
    onSuccess: () => qc.invalidateQueries({ queryKey: orderKeys.all }),
  });
}
```

## Where logic goes (D4, C2)

| Logic | Where |
|---|---|
| Must be enforced (permissions, validation, prices) | the server |
| Display rule over server data (sort, hide, count) | a pure function in `helpers.ts` |
| Fetching, caching, polling, refetching | data hooks |
| Combining several hooks and URL state for one screen | a hook next to the view |
| Rendering and event wiring | the component |

## Where state goes (D5)

| State | Home |
|---|---|
| Server data | the query cache |
| Local UI | the lowest component that needs it |
| Navigable or shareable (tab, filter, selected item) | URL search params |
| Cross-cutting (theme, session, notifications) | a context provider |
| Global client store | the project's existing one. Ask before adding one |
