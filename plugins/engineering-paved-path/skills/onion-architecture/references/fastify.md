# Fastify as the driving adapter

The web framework is the delivery mechanism. It tells the application what to do and does not contain the application. The same split applies to Express, Hono, or NestJS controllers.

## Thin route (OA-F1)

```ts
export default async function ordersRoutes(appBase: FastifyInstance) {
  const app = appBase.withTypeProvider<ZodTypeProvider>();
  const service = app.container.orders;       // wired in the composition root, not here

  app.post('/orders/:id/cancel', { schema: { params: IdParams } }, async (req) => {
    const { customerId } = await getContext(req);
    return service.cancel(customerId, req.params.id);
  });
}
```

A handler does four things:

1. Validates input through the route schema.
2. Resolves who is calling.
3. Calls **one** service method.
4. Chooses the status code and returns a DTO.

Warning signs in a handler: a database handle, an ORM or schema import, a loop that writes rows, a `try/catch` that builds an error body, or calls to several external clients.

## Plugin encapsulation (OA-F2)

- `register` creates a new context. Decorators and hooks added inside a module do not leak to its siblings or parent.
- Declare app-wide infrastructure at the root: the container, error handler, security headers, CORS, and rate limit. Set the error handler before registering modules.
- To share infrastructure across modules, decorate it at the root or wrap it in `fastify-plugin`.
- Per-request state uses `decorateRequest` with a primitive or `null`, filled in an `onRequest` hook. Do not decorate a request with a shared object reference.

## Hooks (OA-F3)

Allowed: authentication, rate limit, request logging, headers. Not allowed: "if the order is closed then…". That is a use case.

## Errors (OA-F4)

Services throw application errors. The root `setErrorHandler` maps them, along with validation failures, to one response shape. Routes don't send error bodies by hand.

## Jobs and streams (OA-F5)

A job handler is a driving adapter: the payload is input, and the body is one service call. Validate the payload like any other input. An event stream is an output channel. Neither queries tables directly.

## Sources

- Fastify, [Plugins Guide](https://fastify.dev/docs/latest/Guides/Plugins-Guide/) and [Decorators](https://fastify.dev/docs/latest/Reference/Decorators/)
