import { describe, expect, it } from "vitest"
import { parseFeed } from "./helpers"

const RSS = `<?xml version="1.0"?>
<rss version="2.0"><channel>
  <title>Blog</title>
  <item>
    <title>First post</title>
    <link>https://example.com/first?utm_source=rss</link>
    <description>An excerpt &amp; more.</description>
    <pubDate>Sun, 13 Dec 2026 08:00:00 GMT</pubDate>
  </item>
  <item>
    <title>Second post</title>
    <link>https://example.com/second</link>
    <description><![CDATA[<p>Rich summary</p>]]></description>
    <pubDate>Sat, 12 Dec 2026 08:00:00 GMT</pubDate>
  </item>
</channel></rss>`

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom blog</title>
  <entry>
    <title>Atom entry</title>
    <link rel="alternate" href="https://example.org/atom-entry"/>
    <summary>Atom summary</summary>
    <updated>2026-12-13T09:30:00Z</updated>
  </entry>
</feed>`

describe("parseFeed", () => {
  it("parses RSS items", () => {
    const items = parseFeed(RSS)
    expect(items).toHaveLength(2)
    expect(items[0].title).toBe("First post")
    expect(items[0].url).toContain("https://example.com/first")
    expect(items[0].excerpt).toContain("An excerpt & more.")
    expect(items[0].publishedAt).toBeTruthy()
  })

  it("parses Atom entries", () => {
    const items = parseFeed(ATOM)
    expect(items).toHaveLength(1)
    expect(items[0].title).toBe("Atom entry")
    expect(items[0].url).toBe("https://example.org/atom-entry")
    expect(items[0].excerpt).toBe("Atom summary")
  })

  it("returns an empty list for non-feed input", () => {
    expect(parseFeed("<html><body>no feed</body></html>")).toEqual([])
    expect(parseFeed("not xml at all")).toEqual([])
  })
})
