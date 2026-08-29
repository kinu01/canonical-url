// The CommonJS build must load with require() and give the same answers as the ESM build.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const cjs = require("../dist/cjs/index.js");

test("require() gets every export", () => {
  assert.equal(typeof cjs.canonicalizeUrl, "function");
  assert.equal(typeof cjs.isWebUrl, "function");
  assert.equal(typeof cjs.hostOf, "function");
  assert.equal(typeof cjs.isTrackingParam, "function");
  assert.ok(cjs.TRACKING_PARAMS instanceof Set);
});

test("CJS and ESM builds agree", async () => {
  const esm = await import("../dist/esm/index.js");
  const samples = [
    "https://EXAMPLE.com/Page/#frag",
    "https://x.com/a?utm_source=news&q=1",
    "https://a.com/",
    "not a url",
  ];
  for (const s of samples) assert.equal(cjs.canonicalizeUrl(s), esm.canonicalizeUrl(s));
});
