'use strict';

const workKey = 'jarvis2-work-items';
const workDialog = $('workDialog');
const workForm = $('workForm');
const workFields = ['area', 'status', 'title', 'project', 'location', 'owner', 'due', 'details', 'action', 'evidence'];
const workList = $('workList');
let workItems = read('work-items', []);
if (!Array.isArray(workItems)) workItems = [];
let editingId = null;

function isOverdue(record) {
  const localToday = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date());
  return record.status !== 'Uzavreté' && record.due && record.due < localToday;
}

function visibleWorkItems() {
  const query = $('workSearch').value.trim().toLocaleLowerCase('sk');
  const area = $('workFilter').value;
  const status = $('workStatusFilter').value;
  return workItems.filter(record =>
    (!area || record.area === area) &&
    (!status || (status === 'overdue' ? isOverdue(record) : record.status === status)) &&
    [record.title, record.project, record.location, record.owner].join(' ').toLocaleLowerCase('sk').includes(query)
  ).sort((left, right) =>
    Number(left.status === 'Uzavreté') - Number(right.status === 'Uzavreté') ||
    (left.due || '9999-12-31').localeCompare(right.due || '9999-12-31')
  );
}

function renderWork() {
  const closed = workItems.filter(record => record.status === 'Uzavreté').length;
  $('workOpen').textContent = workItems.length - closed;
  $('workLate').textContent = workItems.filter(isOverdue).length;
  $('workDone').textContent = closed;
  const records = visibleWorkItems();
  $('downloadOverview').disabled = !records.length;
  workList.replaceChildren();
  $('workEmpty').hidden = records.length > 0;
  $('workEmpty').textContent = workItems.length ? 'Žiadny záznam nezodpovedá vyhľadávaniu.' : 'Zatiaľ nemáte pracovné záznamy.';
  for (const record of records) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'desk-row';
    const name = document.createElement('strong');
    name.textContent = record.title;
    const details = document.createElement('small');
    const due = record.due ? 'Termín ' + dateStr(new Date(record.due + 'T12:00')) : '';
    details.textContent = [record.area, record.project, record.status, due, isOverdue(record) ? 'Po termíne' : '', record.source?.auditName ? 'Z BOZP Auditu' : ''].filter(Boolean).join(' · ');
    button.append(name, details);
    button.onclick = () => openWork(record);
    item.append(button);
    workList.append(item);
  }
}

function updateWorkLabels() {
  const development = $('workArea').value === 'Vývoj aplikácií';
  $('workDetailsLabel').textContent = development ? 'Súčasné a očakávané správanie' : 'Zistenie alebo kontext';
  $('workActionLabel').textContent = development ? 'Ako overiť hotovú zmenu' : 'Opatrenie alebo ďalší krok';
}

function showWorkError(message = '') {
  $('workFormStatus').textContent = message;
  $('workFormStatus').hidden = !message;
}

function openWork(record) {
  editingId = record?.id ?? null;
  workForm.reset();
  for (const field of workFields) {
    if (record && typeof record[field] === 'string') workForm.elements.namedItem(field).value = record[field];
  }
  $('workDialogTitle').textContent = record ? 'Upraviť záznam' : 'Nový záznam';
  $('deleteWork').hidden = $('downloadWork').hidden = !record;
  const source = record?.source;
  $('workSource').hidden = !source;
  $('workSource').textContent = source ? ['Zdroj: BOZP Audit', source.auditName, source.auditDate, 'Stav v prevzatej zálohe: ' + source.sourceStatus].filter(Boolean).join(' · ') : '';
  showWorkError();
  updateWorkLabels();
  workDialog.showModal();
  workForm.elements.namedItem('title').focus();
}

function refreshWorkItems(records) {
  workItems = records;
  renderWork();
  window.dispatchEvent(new Event('jarvis-work-change'));
}

function loadWorkItems() {
  const records = JSON.parse(localStorage.getItem(workKey) ?? '[]');
  if (!Array.isArray(records)) throw new Error('Úložisko pracovných záznamov má neplatný formát.');
  return records;
}

async function updateWorkItems(change) {
  const update = () => {
    const current = loadWorkItems();
    const records = change(current);
    if (records !== current) localStorage.setItem(workKey, JSON.stringify(records));
    refreshWorkItems(records);
  };
  if (navigator.locks) await navigator.locks.request(workKey, update);
  else update();
}

window.addEventListener('storage', event => {
  if (event.key === workKey || event.key === null) {
    try { refreshWorkItems(loadWorkItems()); }
    catch { toast('Pracovné záznamy sa nepodarilo načítať.'); }
  }
});

$('newWork').onclick = () => openWork();
$('cancelWork').onclick = () => workDialog.close();
$('workArea').onchange = updateWorkLabels;
$('workSearch').oninput = renderWork;
$('workFilter').onchange = renderWork;
$('workStatusFilter').onchange = renderWork;
workForm.onsubmit = async event => {
  event.preventDefault();
  const data = new FormData(workForm);
  const fields = Object.fromEntries(workFields.map(field => [field, data.get(field).trim()]));
  if (!fields.title) { showWorkError('Zadajte názov záznamu.'); return; }
  const recordId = editingId;
  try {
    await updateWorkItems(current => {
      const previous = current.find(item => item.id === recordId);
      if (recordId && !previous) throw new Error('Záznam bol odstránený. Otvorte ho znova z pracovného centra.');
      return [{...previous, id: recordId ?? uid(), ...fields}, ...current.filter(item => item.id !== recordId)];
    });
    workDialog.close();
    toast('Záznam uložený.');
  } catch (error) {
    showWorkError(error instanceof DOMException ? 'Záznam sa nepodarilo uložiť do prehliadača.' : error.message);
  }
};
$('deleteWork').onclick = async () => {
  if (!confirm('Odstrániť tento pracovný záznam?')) return;
  const recordId = editingId;
  try {
    await updateWorkItems(current => current.filter(item => item.id !== recordId));
    workDialog.close();
    toast('Záznam odstránený.');
  } catch {
    showWorkError('Záznam sa nepodarilo odstrániť.');
  }
};

function workMarkdown(record, headingLevel) {
  const development = record.area === 'Vývoj aplikácií';
  const lines = [
    '#'.repeat(headingLevel) + ' ' + record.title,
    '',
    '- Oblasť: ' + record.area,
    '- Stav v JARVIS: ' + record.status,
    ...[['Klient alebo aplikácia', 'project'], ['Pracovisko alebo modul', 'location'],
        ['Zodpovedná osoba', 'owner'], ['Termín', 'due']].filter(([, key]) => record[key])
      .map(([label, key]) => '- ' + label + ': ' + record[key]),
  ];
  if (record.source) {
    lines.push('- Zdroj: BOZP Audit');
    if (record.source.auditName) lines.push('- Audit: ' + record.source.auditName);
    if (record.source.auditDate) lines.push('- Dátum auditu: ' + record.source.auditDate);
    if (record.source.sourceStatus) lines.push('- Stav v prevzatej zálohe: ' + record.source.sourceStatus);
  }
  for (const [label, key] of [
    [development ? 'Súčasné a očakávané správanie' : 'Zistenie alebo kontext', 'details'],
    [development ? 'Ako overiť hotovú zmenu' : 'Opatrenie alebo ďalší krok', 'action'],
    ['Podklady a overenie', 'evidence'],
  ]) {
    if (record[key]) lines.push('', '#'.repeat(headingLevel + 1) + ' ' + label, '', record[key]);
  }
  return lines.join('\n');
}

function downloadMarkdown(filename, content) {
  const url = URL.createObjectURL(new Blob([content + '\n'], {type: 'text/markdown;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('downloadWork').onclick = () => {
  const record = workItems.find(item => item.id === editingId);
  if (record) downloadMarkdown('jarvis-pracovny-zaznam.md', workMarkdown(record, 1));
};

$('downloadOverview').onclick = () => {
  const records = visibleWorkItems();
  if (!records.length) return;
  const lines = [
    '# Pracovné centrum JARVIS',
    '',
    'Stav k ' + dateStr(new Date()) + ' · Počet záznamov: ' + records.length,
    '',
    records.map(record => workMarkdown(record, 2)).join('\n\n---\n\n'),
  ];
  downloadMarkdown('jarvis-pracovny-prehlad.md', lines.join('\n'));
};

function checkResult(message) { $('deskCheckResult').textContent = message; }
$('checkMic').onclick = () => startMic(checkResult);
$('checkVoice').onclick = () => {
  checkResult('Prehrávam skúšobnú vetu…');
  speak('Dobrý deň, tu je Jarvis. Hlasová skúška.', ok => {
    checkResult(ok ? 'Skúšobná veta bola prehratá.' : 'Hlas sa nepodarilo prehrať. Skontrolujte zvuk a hlas prehliadača.');
  });
};
$('checkStorage').onclick = () => {
  const key = 'jarvis2-storage-check-' + uid();
  try {
    localStorage.setItem(key, 'ok');
    const result = localStorage.getItem(key) === 'ok';
    localStorage.removeItem(key);
    checkResult(result ? 'Lokálne ukladanie funguje.' : 'Prehliadač skúšobný údaj nenačítal.');
  } catch {
    checkResult('Prehliadač nepovolil lokálne ukladanie.');
  }
};
renderWork();
