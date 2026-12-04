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

function renderWork() {
  const closed = workItems.filter(record => record.status === 'Uzavreté').length;
  $('workOpen').textContent = workItems.length - closed;
  $('workLate').textContent = workItems.filter(isOverdue).length;
  $('workDone').textContent = closed;
  const query = $('workSearch').value.trim().toLocaleLowerCase('sk');
  const area = $('workFilter').value;
  const records = workItems.filter(record =>
    (!area || record.area === area) &&
    [record.title, record.project, record.location, record.owner].join(' ').toLocaleLowerCase('sk').includes(query)
  );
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
    details.textContent = [record.area, record.project, record.status, due, isOverdue(record) ? 'Po termíne' : ''].filter(Boolean).join(' · ');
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
  showWorkError();
  updateWorkLabels();
  workDialog.showModal();
  workForm.elements.namedItem('title').focus();
}

function saveWorkItems(records) {
  try {
    localStorage.setItem(workKey, JSON.stringify(records));
  } catch {
    showWorkError('Záznam sa nepodarilo uložiť. Skontrolujte, či prehliadač povoľuje lokálne ukladanie.');
    return false;
  }
  workItems = records;
  renderWork();
  workDialog.close();
  return true;
}

$('newWork').onclick = () => openWork();
$('cancelWork').onclick = () => workDialog.close();
$('workArea').onchange = updateWorkLabels;
$('workSearch').oninput = renderWork;
$('workFilter').onchange = renderWork;
workForm.onsubmit = event => {
  event.preventDefault();
  const data = new FormData(workForm);
  const fields = Object.fromEntries(workFields.map(field => [field, data.get(field).trim()]));
  if (!fields.title) { showWorkError('Zadajte názov záznamu.'); return; }
  const record = {id: editingId ?? uid(), ...fields};
  const records = [record, ...workItems.filter(item => item.id !== record.id)];
  if (saveWorkItems(records)) toast('Záznam uložený.');
};
$('deleteWork').onclick = () => {
  if (confirm('Odstrániť tento pracovný záznam?') &&
      saveWorkItems(workItems.filter(item => item.id !== editingId))) toast('Záznam odstránený.');
};

$('downloadWork').onclick = () => {
  const record = workItems.find(item => item.id === editingId);
  if (!record) return;
  const development = record.area === 'Vývoj aplikácií';
  const lines = [
    '# ' + record.title,
    '',
    '- Oblasť: ' + record.area,
    '- Stav: ' + record.status,
    ...[['Klient alebo aplikácia', 'project'], ['Pracovisko alebo modul', 'location'],
        ['Zodpovedná osoba', 'owner'], ['Termín', 'due']].filter(([, key]) => record[key])
      .map(([label, key]) => '- ' + label + ': ' + record[key]),
  ];
  for (const [label, key] of [
    [development ? 'Súčasné a očakávané správanie' : 'Zistenie alebo kontext', 'details'],
    [development ? 'Ako overiť hotovú zmenu' : 'Opatrenie alebo ďalší krok', 'action'],
    ['Podklady a overenie', 'evidence'],
  ]) {
    if (record[key]) lines.push('', '## ' + label, '', record[key]);
  }
  const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], {type: 'text/markdown;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'jarvis-pracovny-zaznam.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
