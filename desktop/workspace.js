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

function openWork(record, initial) {
  const values = record ?? initial;
  editingId = record?.id ?? null;
  workForm.reset();
  for (const field of workFields) {
    if (values && typeof values[field] === 'string') workForm.elements.namedItem(field).value = values[field];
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
const updateVoiceActions = () => {
  const hasText = Boolean(voiceDraft.value.trim());
  for (const id of ['voiceToWork', 'voiceToNote', 'voiceCommand']) $(id).disabled = !hasText;
};
voiceDraft.addEventListener('input', updateVoiceActions);
updateVoiceActions();
$('voiceToWork').onclick = () => {
  const details = voiceDraft.value.trim();
  if (!details) return;
  const title = details.split(/\r?\n/, 1)[0].slice(0, 160);
  cancelMic();
  go('desk');
  openWork(undefined, {title, details});
};
$('voiceToNote').onclick = () => {
  const text = voiceDraft.value.trim();
  if (!text) return;
  cancelMic();
  addNote(text);
  go('memory');
  toast('Poznámka uložená.');
};
$('voiceCommand').onclick = () => {
  const text = voiceDraft.value.trim();
  if (!text) return;
  cancelMic();
  go('chat');
  ask(text);
};
$('openMicCheck').onclick = () => {
  cancelMic();
  go('desk');
  $('pcChecks').open = true;
  $('checkMicInput').focus();
};

$('checkMicInput').onclick = async () => {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    checkResult('Tento prehliadač nedokáže zmerať vstup mikrofónu.');
    return;
  }
  cancelMic();
  window.speechSynthesis?.cancel();
  const button = $('checkMicInput');
  button.disabled = $('checkMic').disabled = $('checkVoice').disabled = true;
  const level = $('micLevel');
  $('micLevelPanel').hidden = false;
  level.value = 0;
  checkResult('Otváram mikrofón. Ak prehliadač požiada o prístup, povoľte ho.');
  let stream;
  let audio;
  try {
    audio = new AudioContext();
    const resumed = audio.resume().then(() => true, () => false);
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false},
    });
    if (!await resumed) throw new Error('Meranie zvuku sa nepodarilo spustiť.');
    const input = stream.getAudioTracks()[0];
    const analyzer = audio.createAnalyser();
    audio.createMediaStreamSource(stream).connect(analyzer);
    const samples = new Float32Array(analyzer.fftSize);
    const device = input.label ? ' • ' + input.label : '';
    checkResult('Hovorte približne štyri sekundy' + device + '.');
    let peak = 0;
    await new Promise(resolve => {
      const reading = setInterval(() => {
        analyzer.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
        peak = Math.max(peak, rms);
        level.value = rms ? Math.max(0, 100 + (20 * Math.log10(rms) / 60) * 100) : 0;
      }, 100);
      setTimeout(() => {
        clearInterval(reading);
        resolve();
      }, 4000);
    });
    if (peak >= 0.008) {
      checkResult('Mikrofón zachytil zvuk' + device + '. Teraz môžete overiť prepis cez Vyskúšať diktovanie.');
    } else {
      checkResult('Vstup je tichý alebo veľmi slabý' + device + '. Skontrolujte Systém → Zvuk → Vstup vo Windows.');
    }
  } catch (error) {
    const inputErrors = {
      NotAllowedError: 'Povoľte mikrofón pre JARVIS a skontrolujte povolenia mikrofónu vo Windows.',
      NotFoundError: 'Prehliadač nenašiel mikrofón. Skontrolujte vstupné zariadenie.',
      NotReadableError: 'Mikrofón sa nepodarilo otvoriť. Skontrolujte, či funguje vo Windows.',
      NotSupportedError: 'Prehliadač neposkytol zvukový vstup. Skúste test mikrofónu vo Windows.',
    };
    checkResult(inputErrors[error.name] || 'Vstup mikrofónu sa nepodarilo zmerať.');
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    audio?.close().catch(() => {});
    level.value = 0;
    button.disabled = $('checkMic').disabled = $('checkVoice').disabled = false;
  }
};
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
