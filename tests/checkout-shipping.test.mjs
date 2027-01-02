import assert from "node:assert/strict";
import test from "node:test";
import { onRequestPost } from "../functions/api/quote-checkout.js";

const request = (items, country = "US") => new Request("https://preview.maison-evrand.example/api/quote-checkout", {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: "https://preview.maison-evrand.example" },
  body: JSON.stringify({ country, items }),
});

const blazer = { productId: "blazer-001", size: "M", colour: "Black", quantity: 1 };
const suit = { productId: "suit-001", size: "M", colour: "Midnight Navy", quantity: 1 };
const trousers = { productId: "trouser-001", size: "M", colour: "Charcoal", quantity: 1 };

test("fixed shipping is USD 50 for one product", async () => {
  const response = await onRequestPost({ request: request([blazer]), env: {} });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.shipping, 5000);
  assert.equal(data.total, 16999);
});

test("fixed shipping is USD 65 for two products and USD 80 for three", async () => {
  const two = await (await onRequestPost({ request: request([blazer, suit]), env: {} })).json();
  const three = await (await onRequestPost({ request: request([blazer, suit, trousers]), env: {} })).json();
  assert.equal(two.shipping, 6500);
  assert.equal(three.shipping, 8000);
});

test("additional quantities count as additional products", async () => {
  const response = await onRequestPost({
    request: request([{ ...blazer, quantity: 2 }], "FR"),
    env: {},
  });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.shipping, 6500);
  assert.equal(data.shipping_item_count, 2);
});

test("fixed shipping quote rejects unsupported destinations", async () => {
  const response = await onRequestPost({ request: request([blazer], "IN"), env: {} });
  assert.equal(response.status, 400);
});
