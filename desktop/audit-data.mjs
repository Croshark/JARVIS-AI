const text = (value, limit = 10000) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const id = value => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

function dateInput(value) {
  const raw = text(value, 40);
  const local = raw.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
  const iso = local ? [local[3], local[2].padStart(2, '0'), local[1].padStart(2, '0')].join('-') : raw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const date = new Date(iso + 'T12:00:00Z');
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== iso ? '' : iso;
}

function statusOf(status) {
  if (status === 'Odstránený') return 'Uzavreté';
  if (status === 'V riešení') return 'Rozpracované';
  return 'Otvorené';
}

function findingRecord(finding, context, itemKey) {
  const {audit, template, title, project, date, isFree} = context;
  const question = context.question;
  const details = text(isFree ? finding.description : finding.finding) || text(question?.text);
  const location = text(isFree ? finding.place : finding.place || question?.section, 160);
  const action = text(finding.measure);
  const legal = text(finding.law || finding.customLaw || question?.law, 4000);
  const proof = text(finding.registerMeta?.proofRequired, 1600);
  const evidence = [legal && 'Právny odkaz v BOZP Audite: ' + legal, proof && 'Požadovaný dôkaz: ' + proof]
    .filter(Boolean).join('\n').slice(0, 6000);
  const sourceStatus = text(isFree ? finding.status : finding.resolution, 70) || 'Neodstránený';
  if (isFree && ![details, location, action, legal, text(finding.owner)].some(Boolean)) return null;

  return {
    area: /(^|\s)PO($|\s|[/:–-])|požiarn|pred požiarmi/i.test([title, template?.category].join(' ')) ? 'PO' : 'BOZP',
    status: statusOf(sourceStatus),
    title: details.replace(/\s+/g, ' ').slice(0, 160) || location || 'Nedostatok z kontroly',
    project, location, owner: text(finding.owner, 160), due: dateInput(finding.deadline), details, action, evidence,
    source: {
      system: 'bozp-audit',
      key: JSON.stringify([id(audit.companyId), id(audit.id), itemKey]),
      auditDate: date,
      auditName: title,
      sourceStatus,
      resolvedAt: dateInput(finding.resolvedAt),
      photos: Array.isArray(finding.photos) ? finding.photos.length : 0,
      evidencePhotos: Array.isArray(finding.resolutionEvidence) ? finding.resolutionEvidence.length : 0,
    },
  };
}

async function digestFinding(finding) {
  const content = JSON.stringify([finding.description, finding.place, finding.measure, finding.law].map(value => text(value)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(content));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readFindings(context) {
  const {audit, isFree, template} = context;
  if (!isFree) {
    const questions = new Map((Array.isArray(template?.sections) ? template.sections : []).flatMap(section =>
      (Array.isArray(section?.questions) ? section.questions : []).filter(Boolean)
        .map(question => [id(question.id), {...question, section: section.name}])
    ));
    const answers = audit.answers && typeof audit.answers === 'object' && !Array.isArray(audit.answers) ? audit.answers : {};
    return Object.entries(answers).filter(([, answer]) => answer?.status === 'bad')
      .map(([key, answer]) => findingRecord(answer, {...context, question: questions.get(key)}, ['answer', key]));
  }

  const findings = Array.isArray(audit.findings) ? audit.findings.filter(finding => finding && typeof finding === 'object') : [];
  const occurrences = new Map();
  const records = [];
  for (const finding of findings) {
    const storedId = id(finding.id);
    // Current free inspections can lack a finding ID. The content key survives reordering and status changes.
    const identity = storedId ? ['id', storedId] : ['content', await digestFinding(finding)];
    const counterKey = JSON.stringify(identity);
    const occurrence = (occurrences.get(counterKey) ?? 0) + 1;
    const record = findingRecord(finding, context, ['free', ...identity, occurrence]);
    if (record) {
      occurrences.set(counterKey, occurrence);
      records.push(record);
    }
  }
  return records;
}

export async function readAuditBackup(backup) {
  const db = backup?.db;
  if (!Array.isArray(db?.companies) || !Array.isArray(db.audits)) {
    throw new Error('Vyberte JSON zálohu z BOZP Auditu, ktorá obsahuje firmy a audity.');
  }
  const companies = new Map(db.companies.filter(company => id(company?.id)).map(company => [id(company.id), company]));
  const templates = new Map((Array.isArray(db.templates) ? db.templates : [])
    .filter(template => id(template?.id)).map(template => [id(template.id), template]));
  const audits = [];
  const seen = new Set();
  for (const audit of db.audits) {
    if (!id(audit?.id)) continue;
    const key = JSON.stringify([id(audit.companyId), id(audit.id)]);
    if (seen.has(key)) continue;
    seen.add(key);
    const template = templates.get(id(audit.templateId));
    const isFree = audit.templateId === 'free' || (!audit.templateId && Array.isArray(audit.findings));
    const title = text(audit.templateName || template?.name, 160) || (isFree ? 'Voľná kontrola prevádzky' : 'Audit');
    const project = text(companies.get(id(audit.companyId))?.name, 160) || 'Firma bez názvu';
    const date = text(audit.date, 40);
    const findings = await readFindings({audit, template, isFree, title, project, date});
    audits.push({key, title, project, date, findings});
  }
  return audits.sort((left, right) => dateInput(right.date).localeCompare(dateInput(left.date)));
}
