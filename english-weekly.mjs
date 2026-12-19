import {independent,types} from './english-core.mjs?v=20261207contract';
import {stats,duration} from './english-time.mjs?v=en1212a';
const DAY=86400000, KST=9*3600000, cutoffOffset=11*3600000+50*60000-KST;
const iso=n=>new Date(n).toISOString().slice(0,10);
const dayMs=s=>Date.parse(s+'T00:00:00Z');
const add=(s,n)=>iso(dayMs(s)+n*DAY);
const cutoff=s=>dayMs(s)+cutoffOffset;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const learners={seojun:'서준',chaewon:'채원',youngsun:'영선'};
const labels={independent:'독립 성공',hint:'힌트 후',explanation:'설명 후',repeat:'따라 말하기',incomplete:'미완성'};
const colors={independent:'#16866e',hint:'#6194f4',explanation:'#9b83d5',repeat:'#e5a350',incomplete:'#d7767c'};
const short=s=>s.slice(5).replace('-','/');
const period=s=>short(add(s,-7))+' ~ '+short(s);
const saturday=s=>add(s,(6-new Date(dayMs(s)).getUTCDay()+7)%7);
export function latestWeek(now=Date.now()){
 const local=iso(now+KST);let s=saturday(local);
 return cutoff(s)>now?add(s,-7):s;
}
export function weekOf(r){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(r.date))return null;
 let s=saturday(r.date);
 if(s!==r.date)return s;
 const ended=Date.parse(r.data?.ended_at);
 // Only a verified end timestamp on the local record date resolves a Saturday boundary.
 if(!Number.isFinite(ended)||iso(ended+KST)!==r.date)return null;
 return ended<cutoff(s)?s:add(s,7);
}
export function summarizeWeek(rows,child,end){
 const own=rows.filter(r=>r.kind==='lesson'&&r.child===child&&!r.is_example&&!r.data?.is_example);
 const ls=own.filter(r=>weekOf(r)===end).sort((a,b)=>a.date.localeCompare(b.date));
 const ambiguous=own.filter(r=>!weekOf(r)&&(r.date===end||r.date===add(end,-7)));
 const i=independent(ls),t=stats(ls);
 const completed=ls.filter(r=>r.data.completion==='completed').length,interrupted=ls.filter(r=>r.data.completion==='interrupted').length;
 return {end,ls,ambiguous,i,t,completed,interrupted};
}
const pct=v=>v==null?'미평가':v.toFixed(1)+'%';
const shift=(a,b)=>a==null||b==null?'비교 불가':((a-b>=0?'+':'')+(a-b).toFixed(1)+'%p');
const list=(a,fn)=>a.length?a.map(fn).join(''):'<p class="muted">확인된 기록 없음</p>';
const norm=s=>String(s??'').trim().toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
function errorGroup(c){
 const reason=String(c.reason||'');
 if(/과거|시제|미래|현재형/.test(reason))return '시제';
 if(/복수|단수|단복수/.test(reason)&&!/관사/.test(reason))return '단수·복수';
 if(/관사|모음 소리/.test(reason))return '관사';
 if(/전치사|학년 앞|학년 표현|by myself/.test(reason))return '전치사';
 if(/주어|대명사|이유절/.test(reason))return '주어·대명사';
 if(/동사|have|want|play|can/.test(reason))return '동사·문장 구조';
 return '기타 문장 교정';
}
const errorRows=w=>w.ls.flatMap(r=>(r.data.corrections||[]).map(c=>({...c,date:r.date,group:errorGroup(c)})));
const unique=a=>[...new Set(a.filter(Boolean))];
function metrics(w,p){
 const cell=(n,v,sub)=>'<div class="en-kpi"><span>'+n+'</span><strong>'+v+'</strong><small>'+sub+'</small></div>';
 return '<div class="en-kpis en-primary-kpis">'+cell('수업 기록',w.ls.length+'회','전주 '+p.ls.length+'회 · 완료 '+w.completed+' / 중단 '+w.interrupted)+cell('독립 문장 성공률',pct(w.i.rate),w.i.counts.independent+' / '+w.i.total+'문장 · '+shift(w.i.rate,p.i.rate))+cell('서버 측정 학습 시간',duration(w.t.sum),w.t.n+'회 측정 · '+w.t.unknown+'회 미측정')+'</div>';
}
function graph(history,end){
 return '<div class="weekly-trend"><div class="weekly-legend"><span>독립 성공률</span><small>평가 문장 수(독립/전체)</small></div>'+history.map(w=>'<div class="weekly-trend-row '+(w.end===end?'weekly-selected':'')+'"><span>'+period(w.end)+'</span><div class="weekly-track">'+(w.i.rate==null?'<small>미평가</small>':'<div class="weekly-fill" style="width:'+w.i.rate+'%"></div>')+'</div><b>'+pct(w.i.rate)+'</b><small>'+w.i.counts.independent+'/'+w.i.total+'</small></div>').join('')+'</div>';
}
function distribution(w){
 const total=w.i.total;
 if(!total)return '<p class="muted">평가 가능한 문장 기록 없음</p>';
 return '<div class="weekly-stack" role="img" aria-label="발화 유형별 비율">'+Object.entries(labels).map(([k,n])=>'<div style="width:'+100*(w.i.counts[k]||0)/total+'%;background:'+colors[k]+'" title="'+n+' '+(w.i.counts[k]||0)+'개"></div>').join('')+'</div><div class="weekly-outcomes">'+Object.entries(labels).map(([k,n])=>'<div><i style="background:'+colors[k]+'"></i>'+n+' <b>'+(w.i.counts[k]||0)+'개</b></div>').join('')+'</div>';
}
export function weeklyView(rows,selected,end,now=Date.now()){
 const latest=latestWeek(now), real=rows.filter(r=>r.kind==='lesson'&&r.date&&!r.is_example&&!r.data?.is_example);
 const earliest=real.map(r=>weekOf(r)).filter(Boolean).sort()[0]||add(latest,-7);
 const first=earliest<add(latest,-7)?earliest:add(latest,-7);
 const weeks=[];for(let d=latest;d>=first;d=add(d,-7))weeks.push(d);
 if(!weeks.includes(end))end=latest;
 const w=summarizeWeek(real,selected,end),p=summarizeWeek(real,selected,add(end,-7));
 const history=weeks.filter(d=>d<=end).slice(0,12).reverse().map(d=>summarizeWeek(real,selected,d));
 const old=real.filter(r=>r.child===selected&&weekOf(r)&&weekOf(r)<end);
 const oldExpressions=new Set(old.flatMap(r=>r.data.expressions||[]).map(norm));
 const expressions=unique(w.ls.flatMap(r=>r.data.expressions||[])).filter(s=>!oldExpressions.has(norm(s)));
 const successes=w.ls.flatMap(r=>(r.data.sentences||[]).filter(s=>s.eligible&&s.outcome==='independent').map(s=>({date:r.date,text:s.text})));
 const errors=errorRows(w),prev=errorRows(p),groups=unique(errors.map(c=>c.group)).map(g=>({g,dates:unique(errors.filter(c=>c.group===g).map(c=>c.date)),previous:unique(prev.filter(c=>c.group===g).map(c=>c.date))})).sort((a,b)=>b.dates.length-a.dates.length);
 const targets=unique(w.ls.map(r=>r.data.needs).filter(Boolean));
 const assessment=rows.filter(r=>r.child===selected&&r.kind==='assessment'&&r.date<end).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 const styles='<style>.weekly-trend{display:grid;gap:10px}.weekly-legend,.weekly-trend-row{display:grid;grid-template-columns:minmax(85px,1fr) minmax(55px,2fr) 64px 45px;align-items:center;gap:6px;font-size:12px}.weekly-legend{display:flex;justify-content:space-between;color:#64738e}.weekly-trend-row{padding:8px;border-radius:8px}.weekly-selected{background:#edf3ff}.weekly-track{height:12px;background:#e2e7ef;border-radius:6px;display:flex;align-items:center;overflow:hidden}.weekly-track small{padding-left:3px;font-size:10px}.weekly-fill{height:100%;background:#16866e;border-radius:6px;min-width:0}.weekly-stack{display:flex;height:20px;border-radius:8px;overflow:hidden}.weekly-outcomes{margin-top:12px;display:flex;gap:12px;flex-wrap:wrap;font-size:13px}.weekly-outcomes i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.weekly-selector{display:grid;gap:10px}.weekly-selector select{width:100%;max-width:440px;padding:10px;border:1px solid #cfd8e7;border-radius:8px;background:#fff}.weekly-list{padding-left:20px}.weekly-list li{margin:8px 0}.weekly-error{border-top:1px solid #e6eaf4;padding:10px 0}.weekly-error strong{color:#167a64}@media(max-width:400px){.weekly-trend-row{grid-template-columns:85px minmax(35px,1fr) 56px 36px;padding:6px 2px;font-size:11px}}</style>';
 return styles+'<section class="card"><h2>주간 성장 리포트</h2><div class="weekly-selector"><div class="switch en-child" aria-label="위클리 학습자">'+Object.entries(learners).map(([k,n])=>'<button class="secondary" type="button" data-week-child="'+k+'" aria-pressed="'+(selected===k)+'">'+n+'</button>').join('')+'</div><label>주차 선택<select data-control="weekly-end" aria-label="주차 선택">'+weeks.map(d=>'<option value="'+d+'" '+(end===d?'selected':'')+'>'+d.slice(0,4)+'년 '+period(d)+(d===latest?' · 최근 주차':'')+'</option>').join('')+'</select></label></div><p class="muted">한국시간 '+add(end,-7)+' 11:50 ~ '+end+' 11:50 (종료 시각 미포함) · 최종 저장 수업 실시간 집계</p>'+metrics(w,p)+(w.ls.length?'':'<p class="notice">이번 주 저장된 수업 기록 없음. 수업 미수행으로 판단하지 않습니다.</p>')+'</section><section class="card"><h2>주차별 독립 발화 변화</h2>'+graph(history,end)+'<p class="muted">문장 수와 난이도, 교사 도움 정도에 따라 달라질 수 있습니다. 표본이 없는 주는 미평가로 표시됩니다.</p></section><section class="card"><h2>이번 주 발화 구성</h2>'+distribution(w)+'<h3>지난주</h3>'+distribution(p)+'</section><section class="card"><h2>학습 성과</h2><h3>수업별 문법 · 관찰된 성과</h3>'+list(w.ls,r=>'<div class="weekly-error"><small>'+esc(r.date)+'</small><p><b>'+esc(r.data.grammar||'문법 기록 없음')+'</b></p><p>'+esc(r.data.strengths||'성과 기록 없음')+'</p></div>')+'<h3>처음 기록된 연습 표현</h3><p class="muted">과거 저장 표현과 문구 기준 비교. 습득 확정과 구분합니다.</p><ul class="weekly-list">'+list(expressions,s=>'<li>'+esc(s)+'</li>')+'</ul><h3>독립 활용 확인 사례</h3><ul class="weekly-list">'+list(successes,s=>'<li><small>'+esc(s.date)+'</small> · '+esc(s.text)+'</li>')+'</ul></section><section class="card"><h2>반복 실수 · 취약 영역</h2>'+list(groups,g=>'<p><b>'+esc(g.g)+'</b> · 이번 주 '+g.dates.length+'일 / 지난주 '+g.previous.length+'일'+(g.previous.length?' · 재발 기록':'')+'</p>')+'<details><summary>실제 교정 문장 '+errors.length+'건</summary>'+list(errors,c=>'<div class="weekly-error"><small>'+esc(c.date)+'</small><p>'+esc(c.wrong)+' → <strong>'+esc(c.correct)+'</strong></p><small>'+esc(c.reason)+'</small></div>')+'</details><p class="muted">교정 사유를 기준으로 분류한 기록 일수입니다. 여러 오류가 함께 있으면 대표 영역으로 분류합니다.</p></section><section class="card"><h2>다음 주 커리큘럼 보완</h2><ul class="weekly-list">'+list(targets,s=>'<li>'+esc(s)+'</li>')+'</ul><p>기존 표현을 새로운 상황에서 먼저 독립 발화하도록 기다린 뒤 필요한 경우 힌트와 교정을 제공하고 재검증합니다.</p></section><section class="card"><h2>기록 신뢰도</h2><p>실측 학습 시간 미확인 '+w.t.unknown+'회 · 공식 평가 '+(assessment?esc(assessment.date)+' 기록 있음':'기록 없음')+'</p><p>발음·듣기 등 별도 평가 근거가 부족하면 판단을 보류합니다.</p>'+ (w.ambiguous.length?'<p class="notice">토요일 마감 시간 미확인 '+w.ambiguous.length+'건은 주차 집계에서 제외했습니다: '+w.ambiguous.map(r=>esc(r.date+' '+r.id)).join(', ')+'</p>':'')+'<p class="muted">서버에 도착하지 않은 수업 원본은 사이트에서 확인할 수 없습니다. 예약 리포트의 누락 점검 후 추가 반영된 기록은 자동으로 포함됩니다.</p></section>';
}
