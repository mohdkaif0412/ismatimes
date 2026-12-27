# SEO audit, 27 December 2026

Read from the raw HTML (no JavaScript) of the home page, /en/, a section, a district, a topic, an author,
stories, a live story and a policy page, from robots.txt, both sitemaps and the feeds, and from the code.
Titles, descriptions, canonicals, languages, H1 and structured data were present and correct on every page.

| #   | Finding                                        | True?                               | Effect                                | Fix                                         |
| --- | ---------------------------------------------- | ----------------------------------- | ------------------------------------- | ------------------------------------------- |
| 1   | hreflang goes one way                          | Yes                                 | Google ignores both links             | Worked out from either side                 |
| 2   | No WebSite data on the home page               | Yes                                 | Google guesses the site name          | Added at "/" only                           |
| 3   | Publisher data has no policy links             | Yes                                 | Trust pages are not connected         | Added for published pages only              |
| 4   | Live updates do not change the time            | Yes                                 | A live story looks old                | Newest update counts                        |
| 5   | Sections and districts have no description     | Yes, all 16                         | Nearly the same line everywhere       | Texts for approval: section-descriptions.md |
| 6   | Districts with one story are offered to Google | Yes: Gaya and Aurangabad in English | Thin pages                            | At least 3 stories                          |
| 7   | Small square logo as preview image             | Yes                                 | Poor previews in WhatsApp and Google  | One 1200x630 brand image                    |
| 8   | No link to a YouTube video without JavaScript  | Yes                                 | Reader and robot cannot reach it      | Normal link                                 |
| 9   | Team page is plain text                        | Yes                                 | Google cannot connect people          | Shows real author profiles                  |
| 10  | Bing is not told about changes                 | Yes                                 | Slower in Bing, Copilot               | IndexNow                                    |
| 11  | AI visits count as "other", Gemini as Google   | Yes                                 | You cannot see them                   | Own source "AI tools"                       |
| 12  | One switch for all AI training robots          | Yes                                 | Gemini answers cannot be chosen alone | Two switches                                |
| 13  | Cloudflare's AI settings are not explained     | Yes                                 | They could block search robots        | Step in DEPLOY.md                           |

## The 2,068 imported stories

- 382 summaries were cut off by the old site and end in "…". None has the exact ending "[…]".
- 1,759 lead photos have no description (alt text). 2,558 of all 2,581 photos have no credit.
- 980 lead photos are narrower than 1200px, 466 of them narrower than 800px. 10 stories have no lead photo.
- All stories carry the byline "ISMA TIMES डेस्क" until the names in reporters.csv are approved.

## Official pages that were checked

- Google: [localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions),
  [site names](https://developers.google.com/search/docs/appearance/site-names),
  [article data](https://developers.google.com/search/docs/appearance/structured-data/article),
  [favorites](https://developers.google.com/search/docs/appearance/preferred-sources),
  [AI features](https://developers.google.com/search/docs/appearance/ai-features),
  [Google-Extended](https://developers.google.com/crawling/docs/google-extended)
- IndexNow: [documentation](https://www.indexnow.org/documentation), [questions](https://www.indexnow.org/faq)
- Robots: [OpenAI](https://developers.openai.com/api/docs/bots),
  [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler),
  [Perplexity](https://docs.perplexity.ai/guides/bots), [Apple](https://support.apple.com/en-us/119829),
  [Meta](https://developers.facebook.com/docs/sharing/webmasters/web-crawlers), [Common Crawl](https://commoncrawl.org/ccbot)
- Cloudflare: [AI crawler policies](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/),
  [managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/)
- schema.org: [NewsMediaOrganization](https://schema.org/NewsMediaOrganization), [correction](https://schema.org/correction)

## Photo shapes for Google

Google recommends each lead photo in 16:9, 4:3 and 1:1. The owner said yes on 27 December 2026. New photos
get the shapes they are large enough for, at most about 0.4 MB each. Older photos got them once with
`corepack pnpm photo-shapes`, which only adds files. The live site needs no extra step: its import runs
after this change.
