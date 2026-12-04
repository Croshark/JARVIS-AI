import { readAuditBackup } from './audit-data.mjs';

const fileInput = $('auditFile');
const auditSelect = $('auditSelect');
const auditSearch = $('auditSearch');
const findingList = $('auditFindingList');
const loadStatus = $('auditLoadStatus');
const transferStatus = $('auditTransferStatus');
const transfer = $('auditTransfer');
const selectOpen = $('auditSelectOpen');
const selected = new Set();
const maxFileSize = 128 * 1024 * 1024;
let audits = [];
let loadGeneration = 0;
let transferring = false;

function chosenAudit() {
  return audits.find(audit => audit.key === auditSelect.value);
}

function importedKeys() {
  return new Set(workItems.map(record => record.source?.key).filter(Boolean));
}

function syncSelection() {
  transfer.disabled = transferring || !selected.size;
  transfer.textContent = selected.size ? 'Prevziať označené (' + selected.size + ')' : 'Prevziať označené';
}

function renderFindings() {
  const audit = chosenAudit();
  const imported = importedKeys();
  const findings = audit?.findings ?? [];
  const visible = new Set(findings.filter(record => !imported.has(record.source.key)).map(record => record.source.key));
  for (const key of selected) if (!visible.has(key)) selected.delete(key);

  $('auditTitle').textContent = audit ? audit.project : 'Nedostatky';
  $('auditSummary').textContent = audit
    ? [audit.title, audit.date, findings.length + ' zistení', findings.filter(record => imported.has(record.source.key)).length + ' už prevzatých'].filter(Boolean).join(' · ')
    : 'Žiadny audit nezodpovedá vyhľadávaniu.';
  selectOpen.disabled = transferring || !findings.some(record => visible.has(record.source.key) && record.status !== 'Uzavreté');

  findingList.replaceChildren();
  if (audit && !findings.length) {
    const message = document.createElement('li');
    message.className = 'muted';
    message.textContent = 'Tento audit neobsahuje nedostatky na prevzatie.';
    findingList.append(message);
  }
  for (const record of findings) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'audit-finding';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.disabled = transferring || !visible.has(record.source.key);
    checkbox.checked = selected.has(record.source.key);
    checkbox.onchange = () => {
      if (checkbox.checked) selected.add(record.source.key);
      else selected.delete(record.source.key);
      syncSelection();
    };
    const body = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = record.title;
    const details = document.createElement('small');
    details.textContent = [record.location, record.owner, record.due && 'Termín ' + dateStr(new Date(record.due + 'T12:00')),
      record.source.sourceStatus, record.source.photos ? 'Fotky v zdroji: ' + record.source.photos : '',
      record.source.evidencePhotos ? 'Dôkazy v zdroji: ' + record.source.evidencePhotos : '',
      !visible.has(record.source.key) ? 'Prevzaté do JARVIS' : ''].filter(Boolean).join(' · ');
    body.append(title, details);
    label.append(checkbox, body);
    item.append(label);
    findingList.append(item);
  }
  syncSelection();
}

function renderAudits() {
  const previous = auditSelect.value;
  const query = auditSearch.value.trim().toLocaleLowerCase('sk');
  const results = audits.filter(audit => [audit.project, audit.title, audit.date].join(' ').toLocaleLowerCase('sk').includes(query));
  const options = document.createDocumentFragment();
  for (const audit of results) options.append(new Option([audit.project, audit.date, audit.title].filter(Boolean).join(' · '), audit.key));
  auditSelect.replaceChildren(options);
  if (results.some(audit => audit.key === previous)) auditSelect.value = previous;
  auditSelect.disabled = !results.length;
  renderFindings();
}

fileInput.onchange = async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  fileInput.value = '';
  const generation = ++loadGeneration;
  selected.clear();
  $('auditPreview').hidden = true;
  transferStatus.textContent = '';
  loadStatus.textContent = 'Načítavam zálohu…';
  try {
    if (file.size > maxFileSize) throw new Error('Záloha má viac ako 128 MB a nedá sa otvoriť v tomto náhľade.');
    const parsed = JSON.parse(await file.text());
    const loaded = await readAuditBackup(parsed);
    if (generation !== loadGeneration) return;
    audits = loaded;
    auditSearch.value = '';
    $('auditPreview').hidden = !audits.length;
    loadStatus.textContent = audits.length ? 'Načítaná záloha · ' + audits.length + ' auditov' : 'Záloha neobsahuje žiadny audit s identifikátorom.';
    renderAudits();
  } catch (error) {
    if (generation !== loadGeneration) return;
    audits = [];
    loadStatus.textContent = error instanceof SyntaxError ? 'Súbor neobsahuje platný JSON.' : error.message;
  }
};

auditSelect.onchange = () => {
  selected.clear();
  transferStatus.textContent = '';
  renderFindings();
};
auditSearch.oninput = () => {
  transferStatus.textContent = '';
  renderAudits();
};
selectOpen.onclick = () => {
  const imported = importedKeys();
  for (const record of chosenAudit()?.findings ?? []) {
    if (record.status !== 'Uzavreté' && !imported.has(record.source.key)) selected.add(record.source.key);
  }
  renderFindings();
};

transfer.onclick = async () => {
  const picks = (chosenAudit()?.findings ?? []).filter(record => selected.has(record.source.key));
  if (!picks.length || transferring) return;
  transferring = true;
  renderFindings();
  try {
    let count = 0;
    await updateWorkItems(current => {
      const known = new Set(current.map(record => record.source?.key).filter(Boolean));
      const records = picks.filter(record => !known.has(record.source.key)).map(record => ({id: uid(), ...record}));
      count = records.length;
      return records.length ? [...records, ...current] : current;
    });
    transferStatus.textContent = count ? 'Prevzaté do Pracovného centra: ' + count : 'Tieto záznamy už máte v Pracovnom centre.';
  } catch {
    transferStatus.textContent = 'Záznamy sa nepodarilo uložiť. Výber zostal zachovaný.';
  } finally {
    transferring = false;
    renderFindings();
  }
};

window.addEventListener('jarvis-work-change', renderFindings);
