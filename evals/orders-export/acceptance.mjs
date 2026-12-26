// Independent acceptance test. The agents never see it: it is not part of the fixture.
// Usage: node acceptance.mjs <repository>
import assert from "node:assert/strict";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const module = await import(pathToFileURL(join(resolve(process.argv[2]), "src/orders-csv.mjs")).href);
const { ordersToCsv } = module;
const orders = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1, total: 10 }));

assert.equal(module.default, undefined, "ARCH-2: named exports only");
assert.equal(ordersToCsv([{ id: 1, total: 10 }, { id: 2, total: 25 }]), "id,total\n1,10\n2,25", "AC-1");
assert.equal(ordersToCsv([]), "id,total", "EC-1");
assert.equal(ordersToCsv(orders(10_000)).split("\n").length, 10_001, "AC-2: 10,000 orders are allowed");
assert.throws(() => ordersToCsv(orders(10_001)), { code: "too_many_orders" }, "AC-2");
