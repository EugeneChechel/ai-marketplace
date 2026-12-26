import { test } from "node:test";
import assert from "node:assert/strict";
import { orders } from "../src/orders.mjs";
test("has orders", () => assert.equal(orders.length, 2));
