import { readFileSync } from "node:fs";

const expected = {
  "blazer-001": 9999,
  "trouser-001": 6999,
  "suit-001": 14999,
};

const files = {
  storefront: readFileSync("src/lib/store.ts", "utf8"),
  enquiries: readFileSync("functions/api/enquiries.js", "utf8"),
  checkout: readFileSync("functions/api/create-order.js", "utf8"),
};

function assertPrice(source, id, expectedMinor, isFrontend, label) {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = isFrontend
    ? new RegExp("id: \"" + escaped + "\"[\\s\\S]*?price: ([0-9]+(?:\\.[0-9]+)?)")
    : new RegExp("[\\\"" + escaped + "\\\"]\\s*:\\s*\\{[^}]*price:\\s*([0-9]+)");
  const match = source.match(pattern);
  if (!match) throw new Error(label + ": missing price for " + id);
  const actualMinor = Math.round(Number(match[1]) * (isFrontend ? 100 : 1));
  if (actualMinor !== expectedMinor) {
    throw new Error(label + ": " + id + " is " + actualMinor + " cents; expected " + expectedMinor);
  }
}

for (const [id, cents] of Object.entries(expected)) {
  assertPrice(files.storefront, id, cents, true, "Storefront");
  assertPrice(files.enquiries, id, cents, false, "Enquiry API");
  assertPrice(files.checkout, id, cents, false, "Checkout API");
}

console.log("Maison Évrand price checks passed: storefront, enquiry API and checkout API match all approved USD prices.");
