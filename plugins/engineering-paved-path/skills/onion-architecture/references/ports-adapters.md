# Adding a port and an adapter

Use this when the backend needs a new external system: a third-party API, a language model, a search engine, or a command-line tool.

## Steps

1. **Port (inner ring).** Define an interface shaped by what the use case needs, in domain words and types. Don't mirror the SDK's methods. Put it in `modules/<m>/ports.ts` if one module uses it, or in the shared ports file otherwise.
   ```ts
   export interface IssueTracker {
     findLinkedIssues(ref: ChangeRef): Promise<LinkedIssue[]>;
   }
   ```
2. **Adapter (outer ring).** `src/adapters/<tool>/` implements the port. It is the **only** place that imports the SDK.
   - Validate the foreign payload, then map it to the port's types.
   - Map failures to application errors: missing or rejected credentials to a configuration error, upstream failures to an external service error.
   - Set a timeout. Retry only idempotent calls. Reuse the project's helpers for both.
   - Read keys through the project's configuration or secrets mechanism.
3. **Fake.** Add a deterministic in-memory implementation next to the project's other fakes.
4. **Wire.** Create the adapter in the composition root, and let tests replace it.
5. **Use.** The service receives the port through its constructor and never sees the concrete class.
6. **Test.** Test the adapter against stubbed responses with no real calls, and the service with the fake.

## Checklist

- [ ] The SDK is imported only in the adapter (OA-P1)
- [ ] The adapter returns domain types, never SDK types (OA-P2)
- [ ] The foreign payload is validated and errors are mapped (OA-P2)
- [ ] A fake exists and can be injected (OA-P3)
- [ ] The adapter imports no route, service, or repository (OA-P2)

## Not a port

Use pure in-process libraries directly, such as a schema or graph library. Ask: *would a test need to fake it, or might we replace it?* Only then make it a port.
