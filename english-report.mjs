import {summarize,adultSummary,independent,ordered,today} from './english-core.mjs?v=20261207contract';

// Read-only projections: lesson notes are visible without inventing mastery,
// assessment scores, curriculum records or completed review attempts.
export function reportingData(rows,child,{start='0000-01-01',end=today()}={}){
 const own=rows.filter(r=>r.child===child&&r.date<=end),lessons=ordered(own.filter(r=>r.kind==='lesson'&&r.date>=start));
 const summary=child==='youngsun'?adultSummary(own,end):summarize(own,'0000-01-01',end);
 const unique=values=>{const seen=new Map();for(const x of values){if(typeof x!=='string'||!x.trim())continue;const key=x.trim().toLowerCase().replace(/\s+/g,' ');if(!seen.has(key))seen.set(key,x.trim());}return [...seen.values()];};
 const known=lessons.filter(r=>Number.isFinite(r.data.minutes)),latest=lessons.at(-1)||null;
 return {summary,lessons,latest,independent:independent(lessons),knownMinutes:known.reduce((n,r)=>n+r.data.minutes,0),unknownTime:lessons.length-known.length,hasKnownTime:known.length>0,
  words:unique(lessons.flatMap(r=>r.data.words||[])),expressions:unique(lessons.flatMap(r=>r.data.expressions||[])),
  reviews:unique([...lessons].reverse().flatMap(r=>r.data.review||[])),
  corrections:lessons.flatMap(r=>(r.data.corrections||[]).map(c=>({...c,date:r.date,lesson_id:r.id}))),
  feedback:lessons.map(r=>({id:r.id,date:r.date,strengths:r.data.strengths,needs:r.data.needs,next:r.data.next_topic,guidance:r.data.parent_guidance,attitude:r.data.attitude})),
  hasAssessment:own.some(r=>r.kind==='assessment'),hasCurriculum:own.some(r=>r.kind==='curriculum'),hasItems:own.some(r=>r.kind==='item')};
}
export const timeLabel=m=>!m.lessons.length?'기록 없음':!m.hasKnownTime?'시간 미확인':m.knownMinutes+'분'+(m.unknownTime?' + 미확인':'');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const note=(label,value)=>value?`<div class="en-note"><h3>${esc(label)}</h3><p>${esc(value)}</p></div>`:'';
export function lessonInsights(model,{compact=false}={}){
 const l=model.latest;if(!l)return '<div class="en-empty">저장된 수업을 기다리고 있습니다.</div>';
 const d=l.data;
 return `<section class="card en-lesson-insights"><div class="row"><h2>최근 수업 · ${esc(l.date)}</h2><span class="en-badge">수업 기록</span></div><h3>${esc(d.actual_topic)}</h3><p>${esc(d.content)}</p><div class="en-split">${note('잘한 점',d.strengths)}${note('다음에 연습할 점',d.needs)}</div>${note('다음 수업 목표',d.next_topic)}${d.business_content||d.travel_content?`<details><summary>비즈니스 · 여행 학습 내용</summary>${note('비즈니스',d.business_content)}${note('여행',d.travel_content)}</details>`:''}${compact?'':note('지도 방향',d.parent_guidance)}<details><summary>교정 문장 ${d.corrections?.length||0}개 · 실제 발화 근거</summary>${(d.corrections||[]).map(c=>`<div class="en-correction-note"><s>${esc(c.wrong)}</s><p><b>${esc(c.correct)}</b></p><small>${esc(c.reason)}</small></div>`).join('')||'<p class="muted">교정 기록 없음</p>'}${(d.sentences||[]).map(s=>`<p>${esc(s.text)} <span class="en-badge">${esc({independent:'독립 완성',hint:'힌트 후',explanation:'설명 후',repeat:'따라 말함',incomplete:'미완성'}[s.outcome])}</span><small class="en-evidence">${esc(s.reason)}${s.eligible?'':' · 집계 제외'}</small></p>`).join('')}</details></section>`;
}
export function lessonVocabulary(model){
 return `<section class="card"><h2>수업에서 배운 단어 · 표현</h2><p class="muted">수업 기록에서 모았습니다. 습득 완료나 복습 성공으로 간주하지 않습니다.</p><h3>단어 ${model.words.length}개</h3><div class="en-word-list">${model.words.map(w=>`<span>${esc(w)}</span>`).join('')||'<p class="muted">단어 기록 없음</p>'}</div><h3>표현 ${model.expressions.length}개</h3>${model.expressions.map(x=>`<p class="en-expression">${esc(x)}</p>`).join('')||'<p class="muted">표현 기록 없음</p>'}</section>`;
}
export function lessonReview(model){return `<section class="card"><h2>수업에서 남긴 복습 과제</h2>${model.reviews.length?`<ul class="en-review-list">${model.reviews.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="muted">교사가 남긴 과제입니다. 날짜별 복습 완료 여부는 별도 시도 기록으로 확인합니다.</p>`:'<p class="muted">수업에 기록된 복습 과제가 없습니다.</p>'}</section>`;}
export function periodFeedback(model){return `<section class="card"><h2>기간 내 수업 피드백</h2><p class="muted">저장된 수업 의견입니다. 별도의 AI 종합 분석을 생성하지 않았습니다.</p>${model.feedback.map(f=>`<article class="en-period-note"><h3>${esc(f.date)}</h3>${note('잘한 점',f.strengths)}${note('보완할 점',f.needs)}${note('다음 수업',f.next)}${note('관찰된 참여',f.attitude)}</article>`).join('')||'<p class="muted">이 기간의 수업 기록이 없습니다.</p>'}</section>`;}
