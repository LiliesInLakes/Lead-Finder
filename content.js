// Reads what's already rendered on the page you're viewing while logged in.
// It does not call any site's private API and does not bypass credits/paywalls:
// emails & phones appear only if the site is already showing them.
(() => {
  const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const PHONE = /(\+?\d[\d\s().-]{8,}\d)/;
  const TITLE_HINT = /manager|director|head|lead|vp|vice|chief|founder|officer|specialist|executive|associate|coordinator|president|partner|marketing|outreach|growth|brand|community|relations|evangelist|recruit|talent/i;
  const ROW_SEL = 'tr, [role="row"], li, article, [class*="card" i], [class*="row" i], [class*="result" i], [class*="profile" i]';

  const clean = s => (s || '').replace(/\s+/g, ' ').trim();

  function rowFor(el) {
    let r = el.closest(ROW_SEL);
    // climb if the row only holds the link itself
    let hops = 0;
    while (r && clean(r.innerText).length < 25 && r.parentElement && hops++ < 4) r = r.parentElement.closest(ROW_SEL) || r.parentElement;
    return r;
  }

  function parseRow(row, defaultCompany) {
    const text = row.innerText || '';
    const lines = text.split('\n').map(clean).filter(Boolean);
    const liA = row.querySelector('a[href*="linkedin.com/in/"]');
    const mail = (row.querySelector('a[href^="mailto:"]')?.getAttribute('href') || '').replace('mailto:', '') ||
                 (text.match(EMAIL) || [''])[0];
    const tel = (row.querySelector('a[href^="tel:"]')?.getAttribute('href') || '').replace('tel:', '') ||
                (lines.map(l => (l.match(PHONE) || [''])[0]).find(x => x && x.replace(/\D/g, '').length >= 9) || '');

    // Name: first sensible link text (not linkedin/company) else first line
    let name = '';
    const nameLink = [...row.querySelectorAll('a')].find(a => {
      const t = clean(a.innerText);
      return t && t.length > 2 && t.length < 60 && /^[A-Za-zÀ-ÿ'.\- ]+$/.test(t) &&
        !/linkedin|company|organization|view|email|call|save/i.test(t) &&
        !/\/(companies|organizations|company)\//.test(a.href);
    });
    name = nameLink ? clean(nameLink.innerText) : (lines.find(l => /^[A-Za-zÀ-ÿ'.\- ]{3,50}$/.test(l)) || '');

    const position = lines.find(l => l !== name && l.length < 90 && TITLE_HINT.test(l) && !EMAIL.test(l)) || '';

    let company = clean(row.querySelector('a[href*="/organizations/"], a[href*="/companies/"], a[href*="/company/"]:not([href*="linkedin"])')?.innerText);
    if (!company) {
      company = lines.find(l => l !== name && l !== position && l.length < 50 && !EMAIL.test(l) &&
        !PHONE.test(l) && !/^(view|save|email|call|access|reveal|\d+)/i.test(l)) || '';
    }
    return {
      Company: company || defaultCompany || '',
      Name: name,
      'Contact Number': tel,
      Email: mail,
      Position: position,
      LinkedIn: liA ? liA.href.split('?')[0] : ''
    };
  }

  function scrape(titles, defaultCompany) {
    const anchors = [...document.querySelectorAll('a[href*="linkedin.com/in/"]')];
    let rows = anchors.map(rowFor).filter(Boolean);
    // fallback for sites that hide the LinkedIn link
    if (!rows.length) rows = [...document.querySelectorAll('tr, [role="row"]')].filter(r => EMAIL.test(r.innerText) || TITLE_HINT.test(r.innerText));
    rows = [...new Set(rows)];

    const kw = titles.map(t => t.toLowerCase());
    const out = rows.map(r => parseRow(r, defaultCompany))
      .filter(r => r.Name || r.LinkedIn)
      .filter(r => !kw.length || kw.some(k => r.Position.toLowerCase().includes(k)));
    return out;
  }

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg?.type === 'SCRAPE') {
      // scroll once so lazy-loaded rows render, then scrape
      window.scrollTo(0, document.body.scrollHeight);
      setTimeout(() => {
        window.scrollTo(0, 0);
        send({ rows: scrape(msg.titles || [], msg.defaultCompany || '') });
      }, 1200);
      return true; // async response
    }
  });
})();
