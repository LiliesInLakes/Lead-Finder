INSTALL
1. Chrome -> chrome://extensions -> turn on Developer mode
2. "Load unpacked" -> select this folder
3. Log in to Apollo / RocketReach / SignalHire / Kaspr in the same Chrome profile

USE
1. Click the extension icon. Set titles (marketing, partnership, outreach) and paste company names (one per line).
2. "Open next company" opens search tabs for that company.
   (If a site ignores the URL filters, type the company + title in the site's own search box.)
3. On a results tab, click the extension -> "Scrape this page". Repeat per tab / per page of results.
4. "Download Excel" -> leads_YYYY-MM-DD.xlsx
   Columns: Company | Name | Contact Number | Email | Position | LinkedIn

NOTES
- Emails/phones only show up if the site has revealed them (uses your credits). Click "reveal" on the site first, then scrape.
- Site layouts change; if a field is blank, the heuristics in content.js (parseRow) are the place to tweak.
