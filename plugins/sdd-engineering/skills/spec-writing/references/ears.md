# EARS

EARS (Easy Approach to Requirements Syntax, Mavin et al., 2009) separates the condition from the response. Write triggers in capitals. `shall` marks a mandatory requirement. One sentence is one behavior and one `AC-n`.

## Patterns

| Pattern | Form | Example |
|---|---|---|
| Always true | `The <system> shall <response>.` | `The API shall return only orders of the signed-in customer.` |
| Event | `WHEN <trigger>, the <system> shall <response>.` | `WHEN the customer selects Cancel, the order page shall ask for confirmation.` |
| State | `WHILE <state>, the <system> shall <response>.` | `WHILE a payment is pending, the order page shall disable Cancel.` |
| Unwanted | `IF <condition>, THEN the <system> shall <response>.` | `IF the payment provider does not answer within 10 s, THEN the API shall return 503 provider_unavailable.` |
| Optional | `WHERE <feature is enabled>, the <system> shall <response>.` | `WHERE gift cards are enabled, the checkout shall accept a gift card code.` |
| Combined | `WHILE …, WHEN …, the … shall …` | `WHILE the cart is empty, WHEN the customer opens checkout, the shop shall show the cart page.` |

`<system>` is a concrete, observable part with the same name in every spec: `the API`, `the order page`, `the import job`. Avoid "the system" and "the code".

## Bad and good

| Bad | Why | Good |
|---|---|---|
| `The page should load fast.` | vague, no `shall` | `WHEN the customer opens the order page, the order page shall show the order within 1 s for up to 50 items.` |
| `When the import fails the API returns an error and logs it.` | lowercase trigger, two behaviors | `IF an import fails, THEN the API shall return 422 import_failed.` and `IF an import fails, THEN the import job shall log the reason.` |
| `IF the token is missing, the API shall return 401.` | `IF` without `THEN` | `IF the token is missing, THEN the API shall return 401 unauthorized.` |
| `The service shall call getOrders in orders/service.ts.` | implementation | `The API shall read orders only from the local database.` |
| `The UI shall handle errors properly.` | cannot be checked | `IF loading orders fails, THEN the order list shall show the error text and a Retry button.` |

## Verification hint

Every criterion ends with `(verify: <level>)`. Separate several levels with commas.

| Level | Proves |
|---|---|
| `unit` | pure logic or one component |
| `integration` | a route, a database, or several modules together |
| `e2e` | a user journey through the running product |
| `contract` | the shape of a request, response, event, or schema |
| `manual` | something automation cannot check. Say why under "Open questions" |

This hint helps the planner. It does not choose the test file.

## Checklist for one criterion

- Starts with `The`, `WHEN`, `WHILE`, `IF`, or `WHERE`. `IF` has `THEN`.
- Has one `shall`, or one plus an explicit "and shall never …".
- Uses numbers, exact states, or exact text instead of adjectives.
- Describes something observable: UI, response, log, or stored data.
- Uses glossary terms.
- Is referenced from a user story, an edge case, an NFR, or an untrusted input, unless it is always true.
