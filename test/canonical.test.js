// Runs against the built ESM output, so a broken build fails the suite, not only the types.
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { canonicalizeUrl, isWebUrl, hostOf, isTrackingParam, TRACKING_PARAMS } from "../dist/esm/index.js";

describe("canonicalizeUrl: the four normalisations", () => {
  test("lowercases the host, drops the fragment, strips a trailing slash", () => {
    assert.equal(canonicalizeUrl("https://EXAMPLE.com/Page/#frag"), "https://example.com/Page");
  });

  test("keeps the path case: /Page and /page are different pages on most servers", () => {
    assert.notEqual(canonicalizeUrl("https://a.com/Page"), canonicalizeUrl("https://a.com/page"));
  });

  test("keeps the root slash", () => {
    assert.equal(canonicalizeUrl("https://a.com/"), "https://a.com/");
    assert.equal(canonicalizeUrl("https://a.com"), "https://a.com/");
  });

  test("drops tracking-only query parameters", () => {
    assert.equal(canonicalizeUrl("https://x.com/a?utm_source=news&utm_medium=email"), "https://x.com/a");
    assert.equal(
      canonicalizeUrl("https://github.com/o/r/pull/1?notification_referrer_id=X"),
      "https://github.com/o/r/pull/1",
    );
  });

  test("keeps every non-tracking query parameter, in the given order", () => {
    assert.equal(canonicalizeUrl("https://g.com/search?q=cats&page=2"), "https://g.com/search?q=cats&page=2");
    assert.equal(canonicalizeUrl("https://g.com/search?page=2&q=cats"), "https://g.com/search?page=2&q=cats");
  });

  test("matches tracking keys case-insensitively and after percent-decoding", () => {
    assert.equal(canonicalizeUrl("https://x.com/a?UTM_Source=1"), "https://x.com/a");
    assert.equal(canonicalizeUrl("https://x.com/a?utm%5Fsource=1"), "https://x.com/a");
  });

  test("drops empty keys and keeps a valueless real key", () => {
    assert.equal(canonicalizeUrl("https://x.com/a?&=1&flag"), "https://x.com/a?flag");
  });

  test("a malformed percent sequence in one key does not abort canonicalisation", () => {
    // The key cannot be decoded; it is kept as written, and the tracking key beside it still goes.
    assert.equal(canonicalizeUrl("https://x.com/a?%E0%A4%A=1&utm_source=x"), "https://x.com/a?%E0%A4%A=1");
  });

  test("a distinct path stays distinct", () => {
    assert.notEqual(canonicalizeUrl("https://github.com/o/r/pull/1/changes"), canonicalizeUrl("https://github.com/o/r/pull/1"));
  });

  test("keeps the port, userinfo, and non-http schemes untouched apart from the four rules", () => {
    assert.equal(canonicalizeUrl("https://A.com:8443/x/"), "https://a.com:8443/x");
    assert.equal(canonicalizeUrl("ftp://Files.example.org/pub/"), "ftp://files.example.org/pub");
  });

  test("returns non-URL input trimmed, so callers still get a stable key", () => {
    assert.equal(canonicalizeUrl("  not a url  "), "not a url");
    assert.equal(canonicalizeUrl(""), "");
  });
});

describe("canonicalizeUrl: options", () => {
  test("dropParams removes extra keys, case-insensitively", () => {
    assert.equal(
      canonicalizeUrl("https://x.com/a?Session=abc&q=1", { dropParams: ["session"] }),
      "https://x.com/a?q=1",
    );
  });

  test("keepHash keeps the fragment", () => {
    assert.equal(canonicalizeUrl("https://x.com/a#top", { keepHash: true }), "https://x.com/a#top");
  });

  test("keepTrailingSlash keeps it", () => {
    assert.equal(canonicalizeUrl("https://x.com/a/", { keepTrailingSlash: true }), "https://x.com/a/");
  });

  test("sortParams makes order irrelevant", () => {
    assert.equal(
      canonicalizeUrl("https://x.com/a?b=2&a=1", { sortParams: true }),
      canonicalizeUrl("https://x.com/a?a=1&b=2", { sortParams: true }),
    );
  });

  test("does not mutate the options object or the built-in list", () => {
    const options = { dropParams: ["x"] };
    canonicalizeUrl("https://x.com/a?x=1", options);
    assert.deepEqual(options, { dropParams: ["x"] });
    assert.equal(TRACKING_PARAMS.has("x"), false);
  });
});

describe("helpers", () => {
  test("isWebUrl accepts only http and https", () => {
    assert.equal(isWebUrl("https://a.com"), true);
    assert.equal(isWebUrl("HTTP://a.com"), true);
    assert.equal(isWebUrl("  https://a.com"), true);
    assert.equal(isWebUrl("chrome://settings"), false);
    assert.equal(isWebUrl("file:///etc/hosts"), false);
    assert.equal(isWebUrl("javascript:alert(1)"), false);
    assert.equal(isWebUrl("about:blank"), false);
    assert.equal(isWebUrl(""), false);
  });

  test("hostOf returns the lowercased host with port, or empty for non-URLs", () => {
    assert.equal(hostOf("https://GitHub.com/o/r"), "github.com");
    assert.equal(hostOf("https://a.com:8443/"), "a.com:8443");
    assert.equal(hostOf("nope"), "");
  });

  test("isTrackingParam mirrors the built-in list", () => {
    assert.equal(isTrackingParam("utm_source"), true);
    assert.equal(isTrackingParam("GCLID"), true);
    assert.equal(isTrackingParam("q"), false);
    assert.equal(TRACKING_PARAMS.size, 16);
  });
});
