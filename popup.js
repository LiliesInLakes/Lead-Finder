const $ = id => document.getElementById(id);
const status = t => ($('status').textContent = t);
const COLS = ['Company', 'Name', 'Contact Number', 'Email', 'Position', 'LinkedIn'];

const getStore = () => chrome.storage.local.get({ leads: [], idx: 0, titles: '', companies: '' });

async function init() {
  const s = await getStore();
  if (s.titles) $('titles').value = s.titles;
  $('companies').value = s.companies;
  refreshInfo(s);
}

function refreshInfo(s) {
  const list = parseCompanies($('companies').value);
  $('queueInfo').textContent =
    `Company ${Math.min(s.idx + 1, list.length)}/${list.length} next • ${s.leads.length} leads saved`;
}

const parseCompanies = t => t.split('\n').map(x => x.trim()).filter(Boolean);
const parseTitles = t => t.split(',').map(x => x.trim()).filter(Boolean);

['titles', 'companies'].forEach(id =>
  $(id).addEventListener('input', async () => {
    await chrome.storage.local.set({ titles: $('titles').value, companies: $('companies').value });
    refreshInfo(await getStore());
  })
);

// ---------- open searches for the next company ----------
$('openNext').onclick = async () => {
  const s = await getStore();
  const companies = parseCompanies($('companies').value);
  const titles = parseTitles($('titles').value);
  if (!companies.length) return status('Add at least one company.');
  const company = companies[s.idx % companies.length];
  const q = encodeURIComponent;

  const urls = [];
  if ($('s_apollo').checked) {
    const t = titles.map(x => `personTitles[]=${q(x)}`).join('&');
    urls.push(`https://app.apollo.io/#/people?qKeywords=${q(company)}&${t}`);
  }
  if ($('s_rr').checked)
    urls.push(`https://rocketreach.co/person?keyword=${q(company + ' ' + titles.join(' OR '))}`);
  if ($('s_sh').checked) urls.push('https://www.signalhire.com/search');
  if ($('s_kaspr').checked) urls.push('https://app.kaspr.io/');

  urls.forEach(u => chrome.tabs.create({ url: u, active: false }));
  await chrome.storage.local.set({ idx: (s.idx + 1) % companies.length, currentCompany: company });
  status(`Opened tabs for "${company}". If a site ignored the filters, search the company/title manually there, then click "Scrape this page".`);
  refreshInfo(await getStore());
};

// ---------- scrape active tab ----------
$('scrape').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return status('No active tab.');
  const { currentCompany } = await chrome.storage.local.get('currentCompany');
  try {
    const res = await chrome.tabs.sendMessage(tab.id, {
      type: 'SCRAPE',
      titles: parseTitles($('titles').value),
      defaultCompany: currentCompany || ''
    });
    if (!res || !res.rows) return status('Nothing returned. Open a results page on a supported site and refresh it once.');
    const s = await getStore();
    const key = r => (r.LinkedIn || r.Email || (r.Name + '|' + r.Company)).toLowerCase();
    const seen = new Map(s.leads.map(r => [key(r), r]));
    let added = 0;
    res.rows.forEach(r => {
      const k = key(r);
      if (!k) return;
      if (!seen.has(k)) { seen.set(k, r); added++; }
      else { // fill blanks on existing row
        const old = seen.get(k);
        COLS.forEach(c => { if (!old[c] && r[c]) old[c] = r[c]; });
      }
    });
    const leads = [...seen.values()];
    await chrome.storage.local.set({ leads });
    status(`Found ${res.rows.length} matching rows, ${added} new. Total saved: ${leads.length}.`);
    refreshInfo(await getStore());
  } catch (e) {
    status('Could not talk to the page. Reload the tab and try again. (' + e.message + ')');
  }
};

// ---------- export ----------
$('export').onclick = async () => {
  const { leads } = await getStore();
  if (!leads.length) return status('No leads yet.');
  const ws = XLSX.utils.json_to_sheet(leads, { header: COLS });
  ws['!cols'] = [24, 24, 18, 32, 34, 44].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Leads');
  XLSX.writeFile(wb, `leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
  status(`Exported ${leads.length} rows.`);
};

$('clear').onclick = async () => {
  if (!confirm('Delete all saved leads?')) return;
  await chrome.storage.local.set({ leads: [], idx: 0 });
  status('Cleared.');
  refreshInfo(await getStore());
};

init();
