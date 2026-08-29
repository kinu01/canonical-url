# canonical-url

Turn a URL into a stable identity key. Two links to the same page give the same string, and the string still opens.

```bash
npm install @kinu01/canonical-url
```

```js
import { canonicalizeUrl } from "@kinu01/canonical-url";

canonicalizeUrl("https://EXAMPLE.com/Page/?utm_source=news#top");
// "https://example.com/Page"

canonicalizeUrl("https://github.com/o/r/pull/1?notification_referrer_id=X");
// "https://github.com/o/r/pull/1"

canonicalizeUrl("https://google.com/search?q=cats");
// "https://google.com/search?q=cats"   (a real query stays)
```

Zero dependencies. Ships ESM and CommonJS with TypeScript types for both. Runs on Node 18+, in browsers, in extension service workers, and in edge runtimes: it uses only the WHATWG `URL` class.

## What it changes, and what it leaves alone

Exactly four things change:

1. The host is lowercased (`EXAMPLE.com` becomes `example.com`).
2. The `#fragment` is dropped. A fragment never changes which document the server sends.
3. Tracking-only query parameters are removed: `utm_*`, `gclid`, `fbclid`, `msclkid`, `dclid`, Mailchimp's `mc_cid` / `mc_eid`, Instagram's `igshid`, Twitter's `ref_src` / `ref_url`, and GitHub's `notification_referrer_id`. Keys are matched case-insensitively after percent-decoding.
4. A trailing slash on a non-root path is removed (`/a/` becomes `/a`; `/` stays `/`).

Everything else is kept as given: the scheme, port, userinfo, the path and its case, and every other query parameter in its original order. That is the point: the result is a key you can also open, not a rewritten URL.

Input that is not an absolute URL is returned trimmed, so callers always get a stable key even for things that are not web pages.

## Options

```ts
canonicalizeUrl(url, {
  dropParams: ["session", "sid"], // extra keys to remove (case-insensitive)
  keepHash: true,                 // keep #fragment (default: dropped)
  keepTrailingSlash: true,        // keep /a/ (default: /a)
  sortParams: true,               // sort remaining query pairs by key (default: keep order)
});
```

`sortParams` is off by default on purpose: a few sites read parameters in order, so reordering can change meaning. Turn it on when you know the sites you are keying.

## Helpers

```js
import { isWebUrl, hostOf, isTrackingParam, TRACKING_PARAMS } from "@kinu01/canonical-url";

isWebUrl("https://a.com");       // true
isWebUrl("chrome://settings");   // false  (only http and https)
isWebUrl("javascript:alert(1)"); // false

hostOf("https://GitHub.com/o/r"); // "github.com"
hostOf("nope");                   // ""

isTrackingParam("GCLID"); // true
TRACKING_PARAMS;          // the built-in ReadonlySet<string>
```

## When to use something else

This library is deliberately small and conservative: it is for producing dedup keys (browser history, bookmarks, crawlers, caches) where changing the URL's meaning is worse than missing a match. If you want aggressive normalisation (strip `www.`, force https, remove default ports, sort everything, decode the path), use [normalize-url](https://www.npmjs.com/package/normalize-url); it is excellent at that job.

## Why the tracking list is short

Every key on the list has one job: attribution. Generic keys such as `ref`, `tab`, `page`, `q`, or `id` are left alone even though some sites use them for tracking, because other sites use the same names to select real content. A wrong match merges two different pages; a missed match only leaves two entries for one page. The list errs toward the second.

## Development

```bash
npm test    # builds ESM + CJS, then runs the tests against both built outputs
npm run check   # build, then publint and arethetypeswrong on the packed tarball
```

The tests import the built files, not the source, so a broken build or a wrong `exports` map fails the suite.

## License

MIT
