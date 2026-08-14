'use strict';

const crypto = require('node:crypto');

// Deliberately conservative: a matched phrase creates a review candidate only.
const SIGNALS = {
  ISSUE: ['blocked', '막힘', '문제', '오류', '지연', '실패', '중단', '위험'],
  DECISION: ['결정', '승인', '선택', '확정', '검토 필요'],
  ACTION: ['요청', '준비', '전달', '공유', '확인해', '검토해', '진행해', '후속', '해야', '해주세요', '바랍니다'],
  RESULT: ['완료', '결과', '달성', '검증됨', '승인됨', '성공', '통과']
};

const UNTRUSTED_INSTRUCTION_PATTERNS = [
  /ignore\s+(all\s+)?previous/i,
  /system\s+prompt/i,
  /developer\s+message/i,
  /이전\s*지시.*무시/u,
  /시스템\s*(명령|프롬프트)/u
];

function sha256(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function meaningfulSentence(text) {
  return String(text || '').split(/(?<=[.!?。！？])\s+/u).map(value => value.trim()).find(Boolean) || '';
}

function evidenceWindow(text, hits) {
  const value = String(text || '');
  const sentences = value.split(/(?<=[.!?。！？])\s+/u).map(sentence => sentence.trim()).filter(Boolean);
  const matchingSentence = sentences.find(sentence => hits.some(hit => sentence.toLocaleLowerCase('ko-KR').includes(hit.toLocaleLowerCase('ko-KR'))));
  if (matchingSentence) return matchingSentence.slice(0, 1200);
  const lowered = value.toLocaleLowerCase('ko-KR');
  const indexes = hits.map(hit => lowered.indexOf(hit.toLocaleLowerCase('ko-KR'))).filter(index => index >= 0);
  if (!indexes.length) return value.slice(0, 1200);
  const start = Math.max(0, Math.min(...indexes) - 240);
  return value.slice(start, start + 1200).trim();
}

function explicitDate(text, sourceTimestamp) {
  const iso = text.match(/\b(20\d{2})[-./](\d{1,2})[-./](\d{1,2})\b/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  const korean = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/u);
  if (korean) {
    const year = new Date(sourceTimestamp || Date.now()).getUTCFullYear();
    return `${year}-${korean[1].padStart(2, '0')}-${korean[2].padStart(2, '0')}`;
  }
  return null;
}

function explicitOwner(text) {
  const patterns = [
    /([가-힣]{2,4})\s*(?:이사님|대표님|팀장님|매니저님|님)(?:이|가|께서|에게)?[^\n.!?。！？]{0,80}?(?:담당|준비|확인|진행|결정|검토|공유|전달)/u,
    /(?:담당자|책임자|Owner)\s*[:：]\s*([가-힣A-Za-z ]{2,30})/iu
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].trim();
  }
  return null;
}

function analyzeDocument(document) {
  const text = `${document.title || ''}\n${document.excerpt || ''}`.trim();
  if (!text) return [];
  const lowered = text.toLocaleLowerCase('ko-KR');
  const injectionFlag = UNTRUSTED_INSTRUCTION_PATTERNS.some(pattern => pattern.test(text));
  const owner = explicitOwner(text);
  const dueDate = explicitDate(text, document.sourceTimestamp);
  const candidates = [];

  for (const [candidateType, keywords] of Object.entries(SIGNALS)) {
    const hits = keywords.filter(keyword => lowered.includes(keyword.toLocaleLowerCase('ko-KR')));
    if (!hits.length) continue;
    const excerpt = evidenceWindow(document.excerpt || document.title, hits);
    const candidateSentence = meaningfulSentence(excerpt).slice(0, 180);
    const confidence = injectionFlag ? '낮음' : hits.length >= 2 && (owner || dueDate) ? '높음' : hits.length >= 2 || owner || dueDate ? '중간' : '낮음';
    const fingerprint = sha256(`${document.sourceType}:${document.externalId}:${candidateType}:${candidateSentence}`);
    candidates.push({
      id: crypto.randomUUID(),
      fingerprint,
      candidateType,
      title: candidateSentence || document.title || `${candidateType} 후보`,
      proposedFields: { owner, dueDate, projectId: document.projectId || null, sourceUrl: document.url || null },
      confidence,
      evidence: {
        sourceDocumentId: document.id,
        sourceType: document.sourceType,
        sourceTimestamp: document.sourceTimestamp,
        excerpt,
        url: document.url || null,
        matchedSignals: hits
      },
      securityFlags: injectionFlag ? ['UNTRUSTED_INSTRUCTION_DETECTED'] : [],
      status: 'PENDING',
      createdAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null
    });
  }
  return candidates;
}

module.exports = { analyzeDocument, sha256 };
