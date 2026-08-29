/**
 * Query keys that only carry tracking or attribution data (campaign, click, and referrer ids) and
 * never change which page is shown. Dropping them lets a link and its `?utm_source=...` variant
 * count as the same page. The list is conservative on purpose: generic keys such as `ref`, `tab`,
 * `page`, or `q` are left alone because sites use them to select real content.
 */
export const TRACKING_PARAMS: ReadonlySet<string> = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "utm_id",
  "gclid",
  "fbclid",
  "msclkid",
  "dclid",
  "mc_cid",
  "mc_eid",
  "igshid",
  "ref_src",
  "ref_url",
  "notification_referrer_id",
]);

export interface CanonicalizeOptions {
  /**
   * Extra query keys to drop, in addition to `TRACKING_PARAMS`. Matched case-insensitively
   * after percent-decoding, like the built-in list.
   */
  dropParams?: Iterable<string>;
  /** Keep the `#fragment`. Default: dropped, because a fragment never changes the document. */
  keepHash?: boolean;
  /** Keep a trailing slash on a non-root path. Default: removed, so `/a/` and `/a` match. */
  keepTrailingSlash?: boolean;
  /**
   * Sort the surviving query pairs by key so `?a=1&b=2` and `?b=2&a=1` match. Default: off,
   * because reordering can change the meaning on the rare site that reads parameters in order.
   */
  sortParams?: boolean;
}

/** True for the keys the library treats as tracking-only. */
export function isTrackingParam(key: string): boolean {
  return TRACKING_PARAMS.has(key.toLowerCase());
}

/** True only for real web pages (http or https). Not `chrome://`, `file:`, `about:blank`, or `javascript:`. */
export function isWebUrl(input: string): boolean {
  return /^https?:\/\//i.test(input.trim());
}

/** The lowercased host of an absolute URL (with port, if any), or "" when the input is not one. */
export function hostOf(input: string): string {
  try {
    return new URL(input).host.toLowerCase();
  } catch {
    return "";
  }
}

/** Percent-decode a query key; a malformed sequence such as `%E0%A4%A` is kept as written. */
function decodeKey(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/**
 * Canonicalize a URL so two references to the same page produce the same string: lowercase the
 * host, drop the fragment, remove tracking-only query parameters, and strip a trailing slash.
 * Nothing else is touched: the path, its case, and every non-tracking query pair stay as given,
 * so the result is still a URL you can open.
 *
 * Input that does not parse as an absolute URL is returned trimmed, so callers always get a
 * stable key, even for things that are not web pages.
 */
export function canonicalizeUrl(input: string, options: CanonicalizeOptions = {}): string {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return input.trim();
  }

  if (!options.keepHash) url.hash = "";
  url.host = url.host.toLowerCase();

  if (url.search) {
    const extra = new Set<string>();
    for (const key of options.dropParams ?? []) extra.add(key.toLowerCase());
    const kept = url.search
      .slice(1)
      .split("&")
      .filter((pair) => {
        const key = decodeKey(pair.split("=")[0] ?? "").toLowerCase();
        return key !== "" && !TRACKING_PARAMS.has(key) && !extra.has(key);
      });
    if (options.sortParams) {
      kept.sort((a, b) => {
        const ka = decodeKey(a.split("=")[0] ?? "");
        const kb = decodeKey(b.split("=")[0] ?? "");
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      });
    }
    url.search = kept.length > 0 ? `?${kept.join("&")}` : "";
  }

  if (!options.keepTrailingSlash && url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
  }

  return url.toString();
}
