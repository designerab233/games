# SEO guide for GetPlay.one

## What the site now does by itself (Cloudflare Worker)
- Clean URLs: `/game/<title>-<id>`. Old `?game=ID` links 301-redirect to them.
- Every page is server-rendered: unique `<title>`, meta description, canonical, Open Graph and Twitter tags,
  structured data (WebSite + ItemList on the home page; VideoGame + BreadcrumbList on game pages), and real
  HTML links to every game. Googlebot does not need to run JavaScript to see the content.
- Live `/sitemap.xml` (home + every visible game, with cover images) and `/robots.txt`. Hidden games drop out automatically.
- Admin, API, download and postback URLs are `noindex` and blocked in robots.txt.
- Unknown games return a real 404 (no soft-404s). Favicon at `/favicon.svg`.

## Do this once (only you can)
1. **Point `getplay.one` at the `games` Worker** (Worker > Settings > Domains & Routes). Today the domain shows a different site.
2. Google Search Console: add `https://getplay.one` as a property, verify it (DNS record is easiest),
   then Sitemaps > submit `https://getplay.one/sitemap.xml`.
3. URL Inspection > request indexing for the home page and your top 10 games.
4. Bing Webmaster Tools: import the site from Search Console.

## What moves rankings (the part code cannot do)
- **Unique text per game.** In the admin, write a real description of 80+ words for each game (what it is,
  features, size, platform notes). Copied store descriptions rank poorly. Edit them in the admin panel and Publish.
- **Quality links.** Share games on Reddit/Discord/YouTube descriptions/TikTok bios with links to the game pages.
- **Fresh content.** Add new games regularly. Each publish updates the sitemap date.
- Keep pages fast: cover images under ~200 KB, WebP where possible.
- Check Search Console weekly: Pages (indexing problems), Performance (queries), Core Web Vitals.

## Risks to know about
- Google demotes thin or copied pages and pages that push "download" content behind surveys. Keep the offer wall
  behind the button click (it already is) and never show it on page load.
- Listing modified/cracked games can break Google's and the CPA networks' policies (copyright). That can remove
  the site from search. Prefer official or free-to-play games.
- No tool can guarantee a ranking; new sites usually take weeks to months.
