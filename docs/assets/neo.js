'use strict';
const $=id=>document.getElementById(id), icon=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('jarvis2-'+k))??d}catch{return d}}, store=(k,v)=>{try{localStorage.setItem('jarvis2-'+k,JSON.stringify(v))}catch{toast('Úložisko nie je dostupné. Zmeny nemusia zostať uložené.')}};
let cfg={name:'',theme:'dark',audio:true,voice:'',chatLink:'',askName:'JARVIS Otázka',voiceName:'JARVIS Hlas',includeNotes:false,...read('settings',{}),endpoint:''}, tasks=read('tasks',[]),notes=read('notes',[]),history=read('history',[]),token='',attachment=null,busy=false,listening=false,speaking=false,recognition=null,toastTimer,view='home',lastVoice='';
const desktopMode=document.documentElement.hasAttribute('data-jarvis-desktop');
const windowsDictation=desktopMode && /Windows/i.test(navigator.userAgent);
const voiceDraft=$('voiceDraft');
const pages=[['home','home','Domov'],['voice','mic','Hlas'],['chat','chat','Rozhovor'],['planner','calendar','Plán'],['memory','note','Pamäť'],['shortcuts','plus','Skratky'],['settings','settings','Nastavenia']];
if (desktopMode) {
  pages.unshift(['desk','home','Pracovné centrum'], ['auditDesk','check','BOZP Audit']);
  pages.splice(pages.findIndex(page => page[0] === 'shortcuts'), 1);
  pages.find(page => page[0] === 'voice')[2] = 'Diktovanie';
  $('privacyCopy').textContent = 'Záznamy, história, poznámky a úlohy sa ukladajú v tomto prehliadači. Pracovné údaje môžete exportovať do súboru.';
}
for(const nav of [$('sideNav'),$('bottomNav')])for(const [id,i,label] of pages){if(nav.id==='bottomNav'&&id==='settings')continue;const b=document.createElement('button');b.className='nav-btn';b.dataset.go=id;b.innerHTML=icon(i)+'<span>'+label+'</span>';nav.append(b)}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4200)}
function go(id){if(!pages.some(p=>p[0]===id))id=desktopMode?'desk':'home';view=id;for(const [p] of pages)$(p).hidden=p!==id;document.querySelectorAll('.nav-btn').forEach(b=>{b.classList.toggle('active',b.dataset.go===id);if(b.dataset.go===id)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});$('pageTitle').textContent=pages.find(p=>p[0]===id)[2];if(location.hash!=='#'+id)location.hash=id;window.scrollTo(0,0);if(id==='chat')renderChat();if(id==='home')renderHome();if(id==='planner'||id==='memory')renderLists();if(id==='settings')loadSettings();if(id==='shortcuts')renderShortcuts()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});window.addEventListener('hashchange',()=>go(location.hash.slice(1)));const dateStr=d=>new Intl.DateTimeFormat('sk-SK',{dateStyle:'long'}).format(d), timeStr=d=>new Intl.DateTimeFormat('sk-SK',{hour:'2-digit',minute:'2-digit'}).format(d), uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
function tick(){const d=new Date();$('clock').textContent=timeStr(d);$('today').textContent=new Intl.DateTimeFormat('sk-SK',{weekday:'long',day:'numeric',month:'long'}).format(d).toUpperCase();const h=d.getHours(),g=h<5?'Dobrú noc':h<11?'Dobré ráno':h<18?'Dobrý deň':'Dobrý večer';$('greeting').replaceChildren(document.createTextNode(g+(cfg.name?', '+cfg.name:'')));const s=document.createElement('span');s.textContent='.';$('greeting').append(s)}
function status(){const s=desktopMode?'PC / lokálne':!navigator.onLine?'Bez internetu':'Plus / lokálne';$('status').textContent=s;$('sideStatus').textContent=s;$('sound').innerHTML=icon('volume');$('sound').style.opacity=cfg.audio?'1':'.45';$('sound').setAttribute('aria-pressed',String(cfg.audio))}window.addEventListener('online',status);window.addEventListener('offline',status);
function empty(el,s){const p=document.createElement('div');p.className='empty';p.textContent=s;el.append(p)}
function item(el,text,sub,buttons=[],done=false){const div=document.createElement('div');div.className='item'+(done?' done':'');const main=document.createElement('div');main.className='item-main';main.textContent=text;if(sub){const sm=document.createElement('small');sm.textContent=sub;main.append(sm)}div.append(main);for(const [ic,label,fn] of buttons){const b=document.createElement('button');b.className='icon-btn';b.innerHTML=icon(ic);b.setAttribute('aria-label',label);b.title=label;b.onclick=fn;div.append(b)}el.append(div)}
function renderHome(){tick();const r=$('recent'),u=$('upcoming');r.replaceChildren();u.replaceChildren();const recent=history.filter(m=>m.role==='user').slice(-2).reverse();if(!recent.length)empty(r,'Zatiaľ nemáte žiadny rozhovor. Začnite otázkou alebo hlasom.');recent.forEach(m=>item(r,m.text,timeStr(new Date(m.at)),[['arrow','Otvoriť rozhovor',()=>go('chat')]]));const pending=tasks.filter(t=>!t.done).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));$('taskCount').textContent=pending.length?`${pending.length} otvorené úlohy`:'Úlohy a termíny';if(!pending.length)empty(u,'Žiadne otvorené úlohy. Pridajte si prvú.');pending.slice(0,3).forEach(t=>item(u,t.text,t.date||'Bez termínu'))}
function renderLists(){const t=$('taskList'),n=$('noteList');t.replaceChildren();n.replaceChildren();if(!tasks.length)empty(t,'Zatiaľ nemáte úlohy.');if(!notes.length)empty(n,'Zatiaľ nemáte poznámky.');tasks.forEach(v=>item(t,v.text,v.date||'Bez termínu',[['check',v.done?'Obnoviť úlohu':'Dokončiť úlohu',()=>{v.done=!v.done;saveLists()}],['close','Odstrániť úlohu',()=>{tasks=tasks.filter(x=>x.id!==v.id);saveLists()}]],v.done));notes.forEach(v=>item(n,v.text,dateStr(new Date(v.at)),[['close','Odstrániť poznámku',()=>{notes=notes.filter(x=>x.id!==v.id);saveLists()}]]))}
function saveLists(){store('tasks',tasks);store('notes',notes);renderLists();renderHome()}
function addTask(text,date=''){tasks.push({id:uid(),text,date,done:false});saveLists()}
function addNote(text){notes.unshift({id:uid(),text,at:Date.now()});saveLists()}
$('taskForm').onsubmit=e=>{e.preventDefault();const s=$('taskName').value.trim();if(s){addTask(s,$('taskDate').value);e.target.reset();toast('Úloha pridaná.')}};$('noteForm').onsubmit=e=>{e.preventDefault();const s=$('noteText').value.trim();if(s){addNote(s);e.target.reset();toast('Poznámka uložená.')}};
function renderChat(){const el=$('messages');el.replaceChildren();if(!history.length)empty(el,'Dobrý deň. Som JARVIS. Ako vám môžem pomôcť?');for(const m of history){const b=document.createElement('div');b.className='bubble '+m.role;const sm=document.createElement('small');sm.textContent=(m.role==='user'?'VY':'JARVIS')+' • '+timeStr(new Date(m.at));b.append(sm,document.createTextNode(m.text));el.append(b)}if(busy)empty(el,'JARVIS spracúva otázku…');el.scrollTop=el.scrollHeight}
function saveHistory(){history=history.slice(-150);store('history',history);renderChat();renderHome()}
function localResponse(s,photo){if(photo)return 'Fotografia je vybraná, ale lokálny režim ju nedokáže analyzovať. Najprv nastavte AI bránu s podporou obrázkov.';let q=s.trim().replace(/^jarvis[,:!\s]+/i,'');if(/koľko (je )?hodín|aký je čas|aktuálny čas/i.test(q))return 'Je '+timeStr(new Date())+'.';if(/aký je (dnes )?(deň|dátum)|dnešný dátum|koľkého je/i.test(q))return 'Dnes je '+new Intl.DateTimeFormat('sk-SK',{dateStyle:'full'}).format(new Date())+'.';let m=q.match(/^(?:zapamätaj si|ulož poznámku)[: ,]+(.+)/i);if(m){addNote(m[1]);return 'Uložil som poznámku: '+m[1]+'.'}m=q.match(/^(?:pridaj úlohu|zapíš úlohu)[: ,]+(.+)/i);if(m){addTask(m[1]);return 'Pridal som úlohu: '+m[1]+'.'}if(/^(?:aké mám úlohy|moje úlohy|čo mám na pláne)/i.test(q)){const t=tasks.filter(x=>!x.done);return t.length?'Otvorené úlohy:\n'+t.map(x=>'• '+x.text+(x.date?' — '+x.date:'')).join('\n'):'Nemáte otvorené úlohy.'}if(/^(?:moje poznámky|čo si pamätáš)/i.test(q))return notes.length?notes.map(n=>'• '+n.text).join('\n'):'Zatiaľ nemám uložené poznámky.';if(/^(ahoj|dobrý deň|dobré ráno|dobrý večer)[!. ]*$/i.test(q))return 'Dobrý deň. Som pripravený. Ako vám môžem pomôcť?';return null}
let pending=read('pending','');
function showPending(){ $('handoff').hidden=desktopMode||!pending;$('handoffText').textContent=pending;$('openChat').href=validChat(cfg.chatLink)||'https://chatgpt.com/'; }
function validChat(s){try{const u=new URL(s);return u.origin==='https://chatgpt.com'&&/^\/c\/[a-zA-Z0-9-]+\/?$/.test(u.pathname)&&!u.search&&!u.hash?u.href:''}catch{return ''}}
function finishAnswer(answer){history.push({role:'assistant',text:answer,at:Date.now()});saveHistory();lastVoice=answer;setVoice('Odpoveď pripravená',answer);if(cfg.audio)speak(answer)}
function ask(s){s=s.trim();if((!s&&!attachment)||busy)return;const photo=attachment;if(photo){toast('Fotografiu vyberte priamo v ChatGPT. Do otázky sa automaticky neprenesie.');go('chat');return}history.push({role:'user',text:s,at:Date.now()});saveHistory();const answer=localResponse(s,null);if(answer){finishAnswer(answer);return}if(desktopMode){finishAnswer('Skúste miestny príkaz, napríklad „koľko je hodín“, „pridaj úlohu: kontrola hasiacich prístrojov“ alebo „zapamätaj si: dohodnúť termín obhliadky“. Pracovné záznamy sú v Pracovnom centre.');return}pending=s;store('pending',pending);showPending();setVoice('Otázka pripravená pre ChatGPT Plus',s);go('chat');toast('Vyberte skratku alebo skopírujte otázku do ChatGPT.');}
function promptText(){let s='Odpovedaj po slovensky ako osobný asistent JARVIS.\n\nOtázka: '+pending;if(cfg.includeNotes&&notes.length)s+='\n\nVoliteľný kontext z poznámok: '+notes.slice(0,10).map(n=>n.text).join('\n').slice(0,2500);return s}
const appleDevice=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function launchShortcut(name,text){if(!appleDevice()){toast('Skratky spustíte na iPhone alebo iPade. Na PC použite web ChatGPT.');return}let url='shortcuts://run-shortcut?name='+encodeURIComponent(name);if(text!==undefined)url+='&input=text&text='+encodeURIComponent(text);location.href=url;}
async function copyText(s){try{await navigator.clipboard.writeText(s);toast('Skopírované. Vložte text do ChatGPT.')}catch{ window.prompt('Skopírujte otázku ručne:',s)}}
$('runAsk').onclick=()=>{if(pending){const text=promptText();if(text.length>3500){toast('Otázka je príliš dlhá pre URL skratky. Použite kopírovanie.');return}launchShortcut(cfg.askName,text)}};$('copyPrompt').onclick=()=>copyText(promptText());
if ($('plusVoice')) $('plusVoice').onclick=()=>{if(appleDevice())launchShortcut(cfg.voiceName);else window.open('https://chatgpt.com/','_blank','noopener,noreferrer')};
$('pasteReply').onclick=()=>{$('replyPanel').hidden=false;$('replyInput').focus()};$('cancelReply').onclick=()=>{$('replyPanel').hidden=true;$('replyInput').value=''};$('saveReply').onclick=()=>{const t=$('replyInput').value.trim();if(!t)return;finishAnswer(t);pending='';store('pending','');showPending();$('replyInput').value='';$('replyPanel').hidden=true;toast('Odpoveď uložená lokálne.')};$('readReply').onclick=()=>{const m=history.slice().reverse().find(x=>x.role==='assistant');if(m)speak(m.text);else toast('Zatiaľ nemáte uloženú odpoveď.')};
$('chatForm').onsubmit=e=>{e.preventDefault();if(busy)return;cancelMic();showChatDictation();const q=$('question');const s=q.value;q.value='';ask(s)};$('clearChat').onclick=()=>{if(busy){toast('Najprv dokončite otázku.');return}if(confirm('Vymazať celú históriu rozhovoru?')){history=[];pending='';store('pending','');showPending();saveHistory();toast('História vymazaná.')}};
function setVoice(state, message) {
  $('voiceState').textContent = state;
  if (message !== undefined) $('voiceText').textContent = message;
  $('mic').classList.toggle('listening', listening);
  $('mic').setAttribute('aria-pressed', String(listening));
  $('chatMic').setAttribute('aria-pressed', String(listening));
  if (desktopMode) {
    $('micButtonLabel').textContent = listening ? 'Dokončiť prepis' : 'Mikrofón prehliadača';
    $('stopVoice').disabled = !listening;
  }
}
function speak(s, onResult){if(!('speechSynthesis' in window)){onResult?.(false);return;}const syn=window.speechSynthesis;syn.cancel();const u=new SpeechSynthesisUtterance(s);u.lang='sk-SK';const voices=syn.getVoices();const v=voices.find(v=>v.voiceURI===cfg.voice&&v.lang.toLowerCase().startsWith('sk'))||voices.find(v=>v.lang.toLowerCase().startsWith('sk'));if(v)u.voice=v;u.rate=.98;u.onstart=()=>{speaking=true;setVoice('JARVIS odpovedá',s)};const done=ok=>{speaking=false;setVoice('Pripravený počúvať',s);onResult?.(ok)};u.onend=()=>done(true);u.onerror=()=>done(false);syn.speak(u)}
function showChatDictation(message = '') {
  const panel = $('chatDictationStatus');
  panel.textContent = message;
  panel.hidden = !message;
}
function cancelMic() {
  recognition?.cancel();
}
function startMic(testResult) {
  if (recognition) {
    recognition.finish();
    return;
  }
  if (busy) {
    toast('JARVIS spracúva otázku.');
    return;
  }

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const draftField = !testResult && view === 'voice' ? voiceDraft : null;
  const alternative = windowsDictation ? ' Skúste diktovať do poľa cez Win + H.' : '';
  const failureText = {
    'not-allowed': 'Povoľte mikrofón pre JARVIS v nastaveniach prehliadača.',
    'audio-capture': 'Otvorte nastavenia zvuku a vyberte funkčný vstupný mikrofón.',
    'network': 'Hlasová služba prehliadača nie je dostupná. Skontrolujte pripojenie.',
    'service-not-allowed': 'Prehliadač neposkytol službu rozpoznávania reči.',
    'language-not-supported': 'Hlasová služba prehliadača nepodporuje slovenčinu.',
    'aborted': 'Prehliadač prerušil diktovanie. Spustite ho znova.',
  };
  let timer;
  let recognizer;
  let audioReady = false;
  let soundDetected = false;
  let finishing = false;
  let final = '';
  let draft = '';

  function report(state, message, chatMessage = message) {
    setVoice(state, message);
    if (testResult) testResult(message);
    else if (!draftField) showChatDictation(chatMessage);
  }

  if (!Recognition) {
    const message = 'Prehliadač nepodporuje diktovanie.' + (alternative || ' Použite textové pole v Rozhovore.');
    report('Diktovanie nie je dostupné', message);
    if (!testResult && view === 'chat') $('question').focus();
    return;
  }

  window.speechSynthesis?.cancel();
  speaking = false;
  const session = {
    finish() {
      if (finishing) return;
      finishing = true;
      report('Dokončujem prepis…', draft || 'Čakám na výsledok diktovania.');
      armTimeout(4000);
      try { recognizer.stop(); } catch { complete(); }
    },
    cancel() {
      if (!release()) return;
      abort();
      showChatDictation();
      report('Pripravený počúvať', 'Ťuknite na mikrofón a povedzte otázku.', '');
    },
  };
  recognition = session;
  listening = true;

  function release() {
    if (recognition !== session) return false;
    clearTimeout(timer);
    recognition = null;
    listening = false;
    return true;
  }
  function abort() {
    try { recognizer?.abort(); } catch { /* The browser may have already stopped. */ }
  }
  function noTranscript() {
    return soundDetected
      ? 'Prehliadač zachytil zvuk, ale nevytvoril prepis.'
      : 'Diktovanie nezachytilo reč. Skontrolujte vstupný mikrofón.';
  }
  function writeDraft(transcript) {
    const existing = draftField.value.trimEnd();
    const text = existing ? existing + '\n' + transcript : transcript;
    draftField.value = text.slice(0, draftField.maxLength);
    draftField.dispatchEvent(new Event('input'));
    return draftField.value.length < text.length;
  }
  function fail(message) {
    if (!release()) return;
    abort();
    if (draft && draftField) {
      const truncated = writeDraft(draft);
      report('Čiastočný prepis', truncated ? 'Prepis dosiahol limit poľa.' : 'Skontrolujte neúplný text v poli.');
      return;
    }
    if (!testResult && draft && !$('question').value) $('question').value = draft;
    report('Diktovanie bez výsledku', message + alternative);
  }
  function complete() {
    if (!final) {
      fail(noTranscript());
      return;
    }
    if (!release()) return;
    abort();
    if (testResult) {
      report('Prepis dokončený', 'Rozpoznané: ' + final);
      return;
    }
    if (draftField) {
      const truncated = writeDraft(final);
      report('Prepis v poli', truncated ? 'Prepis dosiahol limit poľa.' : 'Upravte text a vyberte, kam ho uložiť.');
      return;
    }
    showChatDictation();
    ask(final);
  }
  function armTimeout(ms = 15000) {
    clearTimeout(timer);
    timer = setTimeout(complete, ms);
  }
  function heard() {
    if (recognition !== session || soundDetected) return;
    soundDetected = true;
    report('Zachytený zvuk', 'Rozpoznávam reč…');
    if (!finishing) armTimeout();
  }

  try {
    recognizer = new Recognition();
    recognizer.lang = 'sk-SK';
    recognizer.interimResults = true;
    recognizer.onstart = () => {
      if (recognition === session && !audioReady && !soundDetected) report('Čakám na zvuk…', 'Povedzte krátku vetu po slovensky.');
    };
    recognizer.onaudiostart = () => {
      if (recognition !== session) return;
      audioReady = true;
      if (!soundDetected) report('Mikrofón je pripravený', 'Povedzte krátku vetu po slovensky.');
    };
    recognizer.onsoundstart = recognizer.onspeechstart = heard;
    recognizer.onresult = event => {
      if (recognition !== session) return;
      const confirmed = [];
      const interim = [];
      for (const result of Array.from(event.results)) {
        const words = result[0]?.transcript?.trim();
        if (words) (result.isFinal ? confirmed : interim).push(words);
      }
      final = confirmed.join(' ');
      draft = [...confirmed, ...interim].join(' ');
      if (draft) {
        soundDetected = true;
        report('Rozpoznávam reč…', draft);
        if (!finishing) armTimeout();
      }
    };
    recognizer.onerror = event => {
      fail(failureText[event.error] || (event.error === 'no-speech' ? noTranscript() : 'Prehliadač nedokončil diktovanie.'));
    };
    recognizer.onend = complete;
    report('Spúšťam diktovanie…', 'Ak prehliadač požiada o prístup k mikrofónu, povoľte ho.');
    armTimeout();
    recognizer.start();
  } catch {
    fail('Diktovanie sa nepodarilo spustiť. Skontrolujte mikrofón a jeho povolenie.');
  }
}
$('mic').onclick = () => startMic();
$('chatMic').onclick = () => startMic();
$('stopVoice').onclick = () => {
  cancelMic();
  window.speechSynthesis?.cancel();
  speaking = false;
  setVoice('Pripravený počúvať', lastVoice || 'Ťuknite na mikrofón a povedzte otázku.');
};
$('windowsDictationHint').hidden = !windowsDictation;
if (desktopMode) {
  $('pcWindowsDictation').hidden = !windowsDictation;
  $('windowsDictation').onclick = () => {
    cancelMic();
    window.speechSynthesis?.cancel();
    voiceDraft.focus();
    voiceDraft.setSelectionRange(voiceDraft.value.length, voiceDraft.value.length);
    setVoice('Diktovanie Windows', 'Stlačte Win + H a hovorte. Text sa objaví v poli.');
  };
}
$('sound').onclick=()=>{cfg.audio=!cfg.audio;store('settings',cfg);if(!cfg.audio){window.speechSynthesis?.cancel();speaking=false}status();toast(cfg.audio?'Hlasové odpovede zapnuté.':'Hlasové odpovede vypnuté.')};
$('photoQuick').onclick=$('attach').onclick=()=>{if(appleDevice())launchShortcut('JARVIS Foto');else window.open('https://chatgpt.com/','_blank','noopener,noreferrer')};$('photo').onchange=async e=>{const file=e.target.files[0];if(!file)return;e.target.value='';if(!file.type.startsWith('image/')||file.size>15*1024*1024){toast('Vyberte obrázok do 15 MB.');return}try{const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});const img=new Image();img.src=data;await img.decode();const scale=Math.min(1,1400/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.getContext('2d').drawImage(img,0,0,c.width,c.height);attachment={name:file.name,data:c.toDataURL('image/jpeg',.8)};renderAttachment();toast('Fotografia pripravená. Pridajte otázku.')}catch{toast('Obrázok sa nepodarilo načítať. Skúste JPEG alebo PNG.')}};
function renderAttachment(){const el=$('attachment');el.replaceChildren();el.hidden=!attachment;if(!attachment)return;el.className='attachment-preview';const img=document.createElement('img');img.src=attachment.data;img.alt='Vybraný obrázok';const s=document.createElement('span');s.textContent=attachment.name+(cfg.endpoint?' • Odošle sa AI bráne':' • Vyberte aj v ChatGPT; neprenáša sa automaticky');const b=document.createElement('button');b.className='icon-btn';b.innerHTML=icon('close');b.setAttribute('aria-label','Odstrániť fotografiu');b.onclick=()=>{attachment=null;renderAttachment()};el.append(img,s,b)}
const themeQuery=matchMedia('(prefers-color-scheme: light)');function theme(){document.documentElement.dataset.theme=cfg.theme==='system'?(themeQuery.matches?'light':'dark'):cfg.theme}themeQuery.addEventListener?.('change',theme);
function loadVoices(){const select=$('voices');select.replaceChildren(new Option('Automaticky – slovenčina',''));for(const v of (window.speechSynthesis?.getVoices()||[]).filter(v=>v.lang.toLowerCase().startsWith('sk')))select.add(new Option(v.name,v.voiceURI));select.value=cfg.voice;if(select.selectedIndex<0)select.selectedIndex=0}window.speechSynthesis?.addEventListener('voiceschanged',loadVoices);
function loadSettings(){$('name').value=cfg.name;$('theme').value=cfg.theme;$('audio').checked=cfg.audio;$('chatLink').value=cfg.chatLink;$('askName').value=cfg.askName;$('voiceName').value=cfg.voiceName;$('includeNotes').checked=cfg.includeNotes;loadVoices()}
$('settingsForm').onsubmit=e=>{e.preventDefault();Object.assign(cfg,{name:$('name').value.trim().slice(0,40),theme:$('theme').value,audio:$('audio').checked,voice:$('voices').value});store('settings',cfg);theme();status();renderHome();toast('Nastavenia uložené.')};$('plusForm').onsubmit=e=>{e.preventDefault();const link=$('chatLink').value.trim();if(link&&!validChat(link)){toast('Zadajte adresu rozhovoru https://chatgpt.com/c/… bez ďalších parametrov.');return}cfg.chatLink=link;cfg.askName=$('askName').value.trim()||'JARVIS Otázka';cfg.voiceName=$('voiceName').value.trim()||'JARVIS Hlas';cfg.includeNotes=$('includeNotes').checked;delete cfg.endpoint;store('settings',cfg);showPending();toast('Nastavenia uložené.')};$('exportData').onclick=()=>{const blob=new Blob([JSON.stringify({history,tasks,notes,...(desktopMode?{workItems:read('work-items',[])}:{})},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='jarvis-udaje.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
function renderShortcuts(){const cards=[
[cfg.voiceName,'Hlas ChatGPT','V Skratkách pridajte akciu ChatGPT → Voice Mode / Start a voice conversation. Ak chýba, použite Otvoriť aplikáciu → ChatGPT a hlas zapnite v nej.','mic'],
[cfg.askName,'AI otázka','Skratka prijme vstup zo JARVIS. Akcia Ask ChatGPT so vstupom (ak je dostupná), alebo Použiť model → ChatGPT v Apple Intelligence. Potom Kopírovať do schránky + Zobraziť výsledok. Alternatíva: Kopírovať vstup do schránky → Otvoriť aplikáciu ChatGPT → ručne vložiť.','chat'],
['JARVIS Kalendár','Dnešný kalendár','Nájsť udalosti kalendára (dnes) → Zobraziť výsledok; voliteľne Prečítať text.','calendar'],
['JARVIS Pripomienka','Nová pripomienka','Opýtať sa na vstup (text) → Pridať novú pripomienku s týmto textom.','check'],
['JARVIS Foto','Fotografia pre AI','Otvoriť aplikáciu ChatGPT → vybrať fotografiu alebo kameru v ChatGPT. Voliteľne použite priamo dostupnú akciu ChatGPT pre obrázok, ak ju vaša verzia ponúka.','camera'],
['JARVIS Poznámka','Poznámka v iPhone','Opýtať sa na vstup → Vytvoriť poznámku v Apple Notes.','note'],
['JARVIS Ráno','Ranný prehľad','Nájsť dnešné udalosti → Získať aktuálne počasie → zostaviť text → Prečítať text. Voliteľne pridajte AI akciu ChatGPT.','volume'],
['JARVIS Domov','Návrat do JARVIS','URL → https://croshark.github.io/JARVIS-AI/ → Otvoriť URL. Môže otvoriť Safari namiesto nainštalovanej PWA.','home']];const el=$('shortcutCards');el.replaceChildren();for(const [name,title,desc,ic] of cards){const a=document.createElement('article');a.className='panel shortcut-card';const mark=document.createElement('span');mark.className='tile-icon cyan';mark.innerHTML=icon(ic);const h=document.createElement('h3');h.textContent=title;const n=document.createElement('div');n.className='eyebrow';n.textContent=name;const p=document.createElement('p');p.textContent=desc;const b=document.createElement('button');b.className='secondary';b.textContent='Spustiť vytvorenú skratku';b.onclick=()=>launchShortcut(name,name===cfg.askName?'Odpovedaj po slovensky: povedz krátky pozdrav.':undefined);a.append(mark,h,n,p,b);el.append(a)}}
// Animated procedural particle sphere; reacts to recognition/speech state, not measured audio amplitude.
const pts=Array.from({length:1850},(_,i)=>{const y=1-2*(i+.5)/1850;return[y,Math.sqrt(1-y*y),i*2.39996323]});const reduced=matchMedia('(prefers-reduced-motion: reduce)');let lastFrame=0;
function orb(c,t,active){const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const d=Math.min(devicePixelRatio||1,2);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);const cx=w*.5,cy=h*.49,r=Math.min(w,h)*.365,light=document.documentElement.dataset.theme==='light'&&c.id==='voiceOrb';const glow=x.createRadialGradient(cx,cy,r*.15,cx,cy,r*1.6);glow.addColorStop(0,light?'#2a9d8c44':'#39f5c52e');glow.addColorStop(.55,'#25e7bd16');glow.addColorStop(1,'#25e7bd00');x.fillStyle=glow;x.fillRect(0,0,w,h);for(let i=0;i<3;i++){x.save();x.translate(cx,cy);x.rotate(t*.08+i*1.05);x.beginPath();x.ellipse(0,0,r*(1.16+i*.06),r*(.58+i*.13),0,0,Math.PI*2);x.strokeStyle=light?'#148c7655':'#6af5df25';x.lineWidth=.7;x.stroke();x.restore()}const wave=active?.18:.09;let arr=[];for(const [y,rr,a] of pts){const a2=a+t*.32,xx=Math.cos(a2)*rr,z=Math.sin(a2)*rr,f=1+wave*Math.sin(xx*7+y*6+t*2)+wave*.5*Math.cos(z*8-y*5+t*1.3);const yy=y*.94-z*.18,zz=z*.94+y*.18;arr.push([xx*f,yy*f,zz])}arr.sort((a,b)=>a[2]-b[2]);for(const [xx,yy,z] of arr){const k=(z+1)/2;const px=cx+xx*r,py=cy+yy*r;x.fillStyle=light?`rgba(4,${Math.round(100+k*70)},${Math.round(94+k*50)},${.13+k*.8})`:`rgba(${Math.round(32+k*153)},${Math.round(132+k*123)},${Math.round(151+k*80)},${.12+k*.83})`;x.beginPath();x.arc(px,py,.48+k*1.05,0,Math.PI*2);x.fill()}x.strokeStyle=light?'#148c7677':'#6df5d74d';x.beginPath();x.arc(cx,cy,r*1.36,0,Math.PI*2);x.setLineDash([2,10]);x.stroke();x.setLineDash([])}
function frame(ms){if(!document.hidden&&ms-lastFrame>(reduced.matches?1000:33)){lastFrame=ms;const t=reduced.matches?0:ms*.001;if(view==='home')orb($('homeOrb'),t,false);if(view==='voice'&&!desktopMode)orb($('voiceOrb'),t,listening||speaking||busy)}requestAnimationFrame(frame)}
theme();status();renderLists();renderChat();renderHome();showPending();go(location.hash.slice(1));setInterval(tick,15000);requestAnimationFrame(frame);
