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
function distribution(w){
 const total=w.i.total;
 if(!total)return '<p class="muted">평가 가능한 문장 기록 없음</p>';
 return '<div class="weekly-stack" role="img" aria-label="발화 유형별 비율">'+Object.entries(labels).map(([k,n])=>'<div style="width:'+100*(w.i.counts[k]||0)/total+'%;background:'+colors[k]+'" title="'+n+' '+(w.i.counts[k]||0)+'개"></div>').join('')+'</div><div class="weekly-outcomes">'+Object.entries(labels).map(([k,n])=>'<div><i style="background:'+colors[k]+'"></i>'+n+' <b>'+(w.i.counts[k]||0)+'개</b></div>').join('')+'</div>';
}

const ladder=[
 ['단어로 답하기','물이나 사과 그림을 보고 영어로 이름 말하기'],
 ['짧은 문장 만들기','내가 좋아하는 음식이나 가진 물건 말하기'],
 ['정보를 더해 설명하기','크기·색깔·시간·동반자를 넣어 말하기'],
 ['여행 중 간단히 요청하기','카페에서 물 한 잔을 직접 부탁하기'],
 ['조건을 넣어 요청하기','얼음 없이 물 두 잔을 부탁하기'],
 ['되물음에 답해 요청 마치기','직원이 크기나 포장 여부를 물으면 답하고 주문 마치기'],
 ['문제를 설명하고 해결 요청하기','호텔 방의 문제가 무엇인지 설명하고 조치 요청하기'],
 ['대안을 듣고 조율하기','원한 시간에 자리가 없을 때 다른 시간 협의하기'],
 ['근거를 들어 의견 나누기','두 여행 계획을 비교하고 상대 의견에 답하기'],
 ['낯선 상황에서 대화 이끌기','일정이 갑자기 바뀌어도 질문하고 해결책 합의하기']
];
const tokens=t=>norm(t).replaceAll('’',"'").match(/[a-z]+(?:'[a-z]+)?/g)||[];
const skip=new Set("i i'm i've i'll i'd me my we our us it it's am is are was were be a an the on at of in and with to you your he she his her they their this that there do does did can could would may will please for from by as".split(' '));
function stage(s){
 const text=norm(s.text).replaceAll('’',"'"),n=tokens(text).length;
 const tag=String(s.reason||'').match(/^\[실전\s*(10|[1-9])\]\s*\S/);
 if(tag&&n)return +tag[1];
 if(!n||/…|\.\.\./.test(text))return 0;
 if(/^(?:(?:can|could|would) you (?:please )?(?:help|give|bring|check|show|tell|open|call|take|change|pass|send|repeat|get|find|book|speak)\b|(?:can|could|may) (?:i|we) (?:please )?(?:have|get|use|order|borrow|buy|see|try|take)\b|i(?:'d| would) like (?!to\b)|(?:where is|where's|where are|how much is|how do i get to) )/.test(text)&&n>=4){
 return /\b(?:two|three|four|five|without|no ice|extra|instead of|at \d+|for \d+)\b/.test(text)?5:4;
 }
 if(n===1&&!skip.has(text)&&!/\s/.test(text))return 1;
 if(!/^(?:(?:on weekends|after school|today|yesterday|tomorrow|on \w+),? )?(?:(?:i|we|you|he|she|they|it|my \w+|the \w+|pressure) (?:like|love|read|swim|play|have|see|want|need|go|went|eat|ate|am|is|are|can|will|played|studied|watch|make|live|feel|has|work|run|know|enjoy|prefer|draw|do|did|was|were)\b|i'm |it's )/.test(text))return 0;
 return n>=4&&/\b(?:big|small|red|yellow|white|green|black|blue|pink|with|at|on weekends|yesterday|tomorrow|today|after school|because|in the|too|before|every day)\b/.test(text)?3:2;
}
function evidence(ls){
 const out=[];
 for(const r of ls){
 const seen=new Set();
 for(const s of r.data.sentences||[]){
 const key=norm(s.text),id=s.sentence_id||key;
 if(!key||seen.has('id'+id)||seen.has('t'+key))continue;
 seen.add('id'+id);seen.add('t'+key);
 if(s.eligible===true&&s.outcome==='independent')out.push({date:r.date,text:s.text,level:stage(s),words:unique(tokens(s.text.replace(/^my name is\s+.+$/i,"my name is")).filter(t=>!skip.has(t)))});
 }}
 return out;
}
function singleTrend(samples,key,label,unit,color,id,limit){
 const points=samples.map(s=>s[key]),known=points.filter(v=>v!=null);
 const max=limit||Math.max(2,Math.ceil(Math.max(0,...known)/2)*2);
 const x=i=>points.length===1?150:40+i*238/(points.length-1),y=v=>135-v/max*108;
 const latest=points.at(-1),prior=points.at(-2),diff=latest==null||prior==null?null:Math.round((latest-prior)*10)/10;
 const fmt=v=>v==null?'—':v+unit;
 const meaning=unit==='단계'?'<small class="stageMeaning">'+(latest==null?'아직 평가 기록 없음':esc(ladder[latest-1]?.[0]||'단계 기준 확인 필요'))+'</small>':'';
 const ticks=limit===10?[0,4,6,10]:[0,max/2,max];
 let svg='<svg viewBox="0 0 300 171" role="img" aria-label="'+label+' · 전체 '+points.length+'주"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>';
 if(limit===10)svg+='<rect x="34" y="'+y(6)+'" width="252" height="'+(y(4)-y(6))+'" fill="#56cbaa" opacity=".22"/>';
 for(const t of ticks)svg+='<path d="M34 '+y(t)+'H286" stroke="#b7c9e8" stroke-opacity=".22" stroke-dasharray="4 5"/><text x="28" y="'+(y(t)+5)+'" text-anchor="end" fill="#c2d1ec">'+t+'</text>';
 let run=[];
 function draw(){
 if(run.length>1){let d='M'+run[0].join(' ');for(let i=1;i<run.length;i++){const [a,b]=run[i-1],[c,e]=run[i],mid=(a+c)/2;d+=' C'+mid+' '+b+' '+mid+' '+e+' '+c+' '+e}
 svg+='<path d="'+d+' V135 H'+run[0][0]+' Z" fill="url(#'+id+')"/><path fill="none" stroke="'+color+'" stroke-width="8" opacity=".14" d="'+d+'"/><path fill="none" stroke="'+color+'" stroke-width="3.5" stroke-linecap="round" d="'+d+'"/>'}
 run=[]}
 points.forEach((v,i)=>{if(v==null)draw();else run.push([x(i),y(v)])});draw();
 const sampled=new Set(Array.from({length:Math.min(points.length,4)},(_,i)=>Math.round(i*(points.length-1)/Math.max(1,Math.min(4,points.length)-1))));
 points.forEach((v,i)=>{
 const xx=x(i);
 if(sampled.has(i))svg+='<text x="'+xx+'" y="162" fill="#c2d1ec" text-anchor="middle">'+short(samples[i].end)+'</text>';
 if(v==null)return;
 const yy=y(v);
 svg+='<circle cx="'+xx+'" cy="'+yy+'" r="'+Math.min(5,90/points.length)+'" fill="#17243f" stroke="'+color+'" stroke-width="2.5"><title>'+samples[i].end+' · '+fmt(v)+'</title></circle>';
 if(sampled.has(i))svg+='<text x="'+Math.min(272,Math.max(48,xx))+'" y="'+(yy-10)+'" fill="'+color+'" stroke="#16233d" stroke-width="3" paint-order="stroke" font-weight="800" text-anchor="middle">'+v+'</text>';
 });
 if(!known.length)svg+='<text x="160" y="88" text-anchor="middle" fill="#d6def2">측정 기록 없음</text>';
 return '<article class="growthMini"><h3>'+label+'</h3><strong style="color:'+color+'">'+fmt(latest)+'</strong>'+meaning+'<small>'+(diff==null?'전주 비교 불가':!diff?'전주와 동일':'전주 대비 '+(diff>0?'+':'')+diff+(unit==='%'?'%p':unit))+'</small>'+svg+'</svg></article>';
}
function trends(own,history,options){
 const wordDays=new Map(), recent=[];
 const samples=history.map(w=>{
 const a=evidence(w.ls),used=new Set();
 for(const s of a){for(const t of s.words){if(!wordDays.has(t))wordDays.set(t,new Set());wordDays.get(t).add(s.date);used.add(t)}}
 recent.push(a);if(recent.length>4)recent.shift();
 const levels=ladder.map((_,i)=>unique(recent.flat().filter(s=>s.level===i+1).map(s=>s.date)).length);
 const has=w.i.total>0,record=w.ls.length>0;
 return {end:w.end,level:Math.max(0,...a.map(s=>s.level))||null,confirmed:has?levels.findLastIndex(n=>n>=2)+1||null:null,
 words:has?wordDays.size:null,used:has?used.size:null,reuse:has?[...wordDays.values()].filter(d=>d.size>=2).length:null,solo:w.i.rate,correct:has?w.i.counts.independent:null,attempts:w.i.total||null,
 count:record?w.ls.length:null,minutes:w.t.sum==null?null:Math.round(w.t.sum/6)/10,unknown:w.t.unknown,days:record?unique(w.ls.map(s=>s.date)).length:null,done:record?w.completed:null,
 repeat:has?Math.round(w.i.counts.repeat*1000/w.i.total)/10:null,help:has?Math.round((w.i.counts.hint+w.i.counts.explanation)*1000/w.i.total)/10:null};
 });
 const defs=[['level','주간 최고 단계','단계',10],['confirmed','4주 내 재확인','단계',10],['solo','독립 성공률','%',100],['words','누적 사용 단어','개'],['used','주간 사용 단어','개'],['reuse','누적 재사용 단어','개'],['correct','혼자 만든 문장','개'],['count','주간 수업','회'],['minutes','측정 학습 시간','분'],['attempts','평가 문장','개'],['repeat','따라 말한 비율','%',100],['help','도움받은 비율','%',100],['days','수업한 날','일'],['done','완료 수업','회']];
 const cards=defs.map(([k,n,u,l],i)=>singleTrend(samples,k,n,u,['#61a9ff','#ff87ae','#65e3c2'][i%3],(options.prefix||'growth')+'Plot'+i,l));
 const style='<style>.growthAll{margin-top:16px;container-type:inline-size}.growthAll .gg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}.growthAll .growthMini{min-width:0;padding:16px 0 6px;color:#eff5ff;background:radial-gradient(circle at 95% 0,#536cff20,transparent 42%),linear-gradient(135deg,#172a4c,#14203a 55%,#251b40);border:1px solid #314263;border-radius:20px;overflow:hidden}.en .growthMini h3,.growthMini strong,.growthMini small{display:block;padding:0 14px;margin:0}.en .growthMini h3{font-size:16px;color:#eef4ff}.growthMini strong{font-size:26px;font-variant-numeric:tabular-nums}.growthMini small{color:#c4d2e9;font-size:13px}.growthMini .stageMeaning{font-size:14px;font-weight:650;color:#e9f2ff;line-height:1.45;word-break:keep-all;min-height:2.9em;margin:4px 0 5px}.growthAll .stageGuide{background:#fff;border:1px solid #dbe4ef;border-radius:12px;padding:4px 12px;margin:12px 0}.stageGuide summary{color:#244f98;font-weight:650}.stageGuide p{margin:8px 0;line-height:1.45}.en .growthMini svg{display:block;width:100%;max-width:100%;min-width:0;height:auto;font-size:15px;margin-top:8px}.ggTable{overflow:auto;max-height:420px}.ggTable table{white-space:nowrap;font-size:13px;border-collapse:separate;border-spacing:0}.ggTable th,.ggTable td{padding:8px;text-align:right;background:white}.ggTable tr>*:first-child{position:sticky;left:0;background:#eef3ff;z-index:1}.ggTable th{position:sticky;top:0;background:#eef3ff;z-index:2}.ggTable thead th:first-child{z-index:3}@container(max-width:680px){.growthAll .gg{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.en .growthMini h3{font-size:14px}.en .growthMini svg{font-size:18px}.growthAll .growthMini{border-radius:15px}.growthMini strong{font-size:22px}.growthMini small{font-size:11px}.growthMini .stageMeaning{font-size:12px}.en .growthMini h3,.growthMini strong,.growthMini small{padding:0 9px}}</style>';
 return style+'<section class="growthAll"><h2>전체 주차 성장 추이</h2><p class="muted">'+add(samples[0].end,-7)+' ~ '+samples.at(-1).end+' · '+samples.length+'주 · 토요일 11:50 마감</p><p class="muted">각 카드의 숫자는 마지막 마감 주 기준입니다. 초록 구간은 여행 요청 4~6단계이며, 미측정 주는 비워 둡니다.</p><div class="stageGuide"><details><summary>1~10단계 기준과 평가 방법</summary>'+ladder.map(([n,t],i)=>'<p><b>'+(i+1)+' · '+n+'</b><br>'+t+'</p>').join('')+'<p>평가 대상인 독립 발화만 봅니다. 1~5는 일부 영어 문장 패턴을 자동 분류한 참고치입니다. 6 이상은 수업 평가 근거에 [실전 6]처럼 단계와 대화 근거가 기록된 경우만 표시합니다. 이 기록은 자동 분류보다 우선합니다. 인식하지 못한 표현과 연습·따라 말하기는 단계 판단에서 제외합니다.</p></details></div><div class="gg">'+cards.slice(0,9).join('')+'</div><details class="card"><summary>평가 문장·도움 비율·수업일 등 추가 그래프 5개</summary><div class="gg">'+cards.slice(9).join('')+'</div></details><details class="card"><summary>전체 주차별 수치표</summary><div class="ggTable"><table><thead><tr><th>마감일</th>'+defs.map(d=>'<th>'+d[1]+'</th>').join('')+'</tr></thead><tbody>'+samples.slice().reverse().map(s=>'<tr><td>'+s.end+'</td>'+defs.map(([k,n,u])=>'<td>'+(s[k]==null?'—':s[k]+u)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details><p class="muted">시간 미확인 수업 '+samples.reduce((a,s)=>a+s.unknown,0)+'회는 시간 합계에서 제외했습니다. 도움 비율은 힌트와 설명을 합친 값입니다.</p></section>';
}
function growthPanel(real,selected,end,history,options){
 const own=real.filter(r=>r.child===selected&&weekOf(r)&&weekOf(r)<=end);
 const week=d=>own.filter(r=>weekOf(r)===d);
 const all=evidence(own),current=evidence(week(end)),past=evidence(own.filter(r=>weekOf(r)<end));
 const recent=evidence(own.filter(r=>weekOf(r)>add(end,-28)));
 const vocab=a=>unique(a.flatMap(e=>e.words)).sort();
 const words=vocab(all),thisWords=vocab(current),oldWords=new Set(vocab(past));
 const fresh=thisWords.filter(t=>!oldWords.has(t));
 const reused=words.filter(t=>unique(all.filter(e=>e.words.includes(t)).map(e=>e.date)).length>=2);
 const peak=a=>Math.max(0,...a.map(e=>e.level));
 const high=peak(recent),sample=recent.filter(e=>e.level===high).at(-1);
 const stable=Math.max(0,...ladder.map((_,i)=>unique(recent.filter(e=>e.level===i+1).map(e=>e.date)).length>=2?i+1:0));
 const requests=recent.filter(e=>e.level>=4&&e.level<=6);
 const target=high===10?10:high?high+1:recent.length?2:1;
 const chip=a=>a.length?a.map(t=>'<span>'+esc(t)+'</span>').join(''):'<small>확인된 단어 없음</small>';
 return '<div class="wg"><section class="card"><h2>'+learners[selected]+' · 혼자 할 수 있는 영어</h2><div class="wgHero"><div><small>최근 4주 관찰 최고 단계</small><h2>'+(high?high+' / 10 · '+ladder[high-1][0]:'판단 자료 부족')+'</h2>'+(high?'<p>'+esc(sample.text)+' <small>· '+short(sample.date)+'</small></p>':'')+'</div><div class="wgScale">'+ladder.map((l,i)=>'<span class="'+(high===i+1?'wgPeak':i>=3&&i<=5?'wgTravel':'')+'">'+(i+1)+'</span>').join('')+'</div><p>다른 날에도 확인한 최고 단계 <b>'+(stable?stable+'단계':'재확인 필요')+'</b></p><p>여행 요청 4~6단계 · '+(requests.length?esc(requests.at(-1).text)+' ('+short(requests.at(-1).date)+')':'독립 요청 기록 미확인')+'</p></div><p class="muted">가족용 관찰 기준입니다. 최고 단계는 한 번이라도 혼자 해낸 과제이며, 같은 단계를 2일 이상 수행하면 재확인으로 표시합니다. 미평가는 실패를 뜻하지 않습니다.</p></section>'+
 '<section class="card"><h2>혼자 사용한 단어</h2><div class="wgStats">'+[['누적 사용',words.length],['최근 4주',vocab(recent).length],['다른 날 재사용',reused.length]].map(([n,v])=>'<div><small>'+n+'</small><strong>'+(v==='—'?v:v+'개')+'</strong></div>').join('')+'</div><p class="wgWords">'+chip(reused.slice(0,10))+'</p><details><summary>단어 목록과 집계 기준</summary><h3>다른 날에도 사용</h3><p class="wgWords">'+chip(reused)+'</p><h3>누적 사용</h3><p class="wgWords">'+chip(words)+'</p><p>최근 마감 주까지 독립 문장에서 사용한 영어 단어의 서로 다른 표기 수입니다. 대명사·관사 등 일부 기능어를 제외하며 이름과 활용형이 포함될 수 있습니다. 다른 날 재사용은 2일 이상 등장한 단어입니다. 전체 어휘력이나 암기량을 뜻하지 않습니다.</p></details></section>'+
 '<section class="card"><h2>다음 실전 단계</h2><p><b>'+target+'단계 · '+ladder[target-1][0]+'</b></p><p>'+ladder[target-1][1]+'</p><p class="muted">먼저 영어 예시 없이 시도하고, 다른 날 대상이나 장소를 바꿔 다시 확인하세요.</p></section></div>';
}

function expressionBook(ls,filter){
 const map=new Map();
 for(const r of ls){
 const row=t=>{const key=norm(t);if(!key)return null;
 if(!map.has(key))map.set(key,{text:t,dates:new Set(),solo:new Set(),fix:[],support:new Set(),topics:new Set()});
 const e=map.get(key);e.dates.add(r.date);if(r.data.actual_topic)e.topics.add(r.data.actual_topic);return e};
 for(const t of r.data.expressions||[])row(t);
 for(const s of evidence([r]))row(s.text)?.solo.add(r.date);
 for(const c of r.data.corrections||[])row(c.correct)?.fix.push({...c,date:r.date});
 for(const s of r.data.sentences||[]){const e=map.get(norm(s.text));if(e&&labels[s.outcome]&&s.outcome!=='independent')e.support.add(labels[s.outcome])}
 }
 const entries=[...map.values()].sort((a,b)=>[...b.dates].at(-1).localeCompare([...a.dates].at(-1)));
 const sets={all:['전체',entries],review:['교정 복습',entries.filter(e=>e.fix.length)],solo:['혼자 말함',entries.filter(e=>e.solo.size)],practice:['독립 확인 전',entries.filter(e=>!e.solo.size)]};
 const shown=sets[filter]?.[1]||entries;
 return '<section class="card"><h2>수업 중 학습한 주요 표현</h2><p class="muted">전체 수업 · 같은 문장은 한 번만 표시합니다. 교정 복습에서 정답을 열기 전에 먼저 말해 보세요.</p><div class="en-chips">'+Object.entries(sets).map(([k,[name,a]])=>'<button type="button" class="secondary" data-book="'+k+'" aria-pressed="'+(k===filter)+'">'+name+' '+a.length+'</button>').join('')+'</div></section>'+
 (shown.length?shown.map(e=>{const last=e.fix.at(-1),status=e.solo.size>=2?'여러 날 독립 사용':e.solo.size?'혼자 말함':'독립 확인 전';
 return '<article class="card"><small>'+esc([...e.dates].at(-1))+' · '+status+'</small><h3>'+esc(filter==='review'?last.wrong:e.text)+'</h3><details><summary>'+(filter==='review'?'교정 문장과 이유 보기':'수업 맥락과 복습 기록')+'</summary>'+(last?'<p><b>'+esc(e.text)+'</b></p>':'')+e.fix.map(c=>'<p>'+esc(c.date)+' · '+esc(c.wrong)+' → <b>'+esc(c.correct)+'</b><br>'+esc(c.reason)+'</p>').join('')+'<p>'+esc([...e.topics].join(' · '))+'</p><small>수업일 '+esc([...e.dates].join(', '))+(e.solo.size?' · 독립 사용 '+esc([...e.solo].join(', ')):'')+' '+esc([...e.support].join(' · '))+'</small></details></article>'}).join(''):'<section class="card">해당하는 표현 기록이 없습니다.</section>');
}
function weeklyBrief(w,p,old,groups){
 const dates=unique(w.ls.map(r=>r.date)),prior=unique(p.ls.map(r=>r.date));
 const a=evidence(w.ls),seen=new Set(evidence(old).flatMap(s=>s.words));
 const words=unique(a.flatMap(s=>s.words)),fresh=words.filter(t=>!seen.has(t)),again=words.filter(t=>seen.has(t));
 const carry=groups.filter(g=>g.g!=='기타 문장 교정'&&(g.previous.length||g.dates.length>1));
 const goal=w.ls.at(-1)?.data.next_topic||w.ls.at(-1)?.data.needs;
 const next=carry[0]?.g;
 const practice={'시제':'어제 한 일과 내일 할 일을 같은 동사로 바꿔 말하기','단수·복수':'그림 속 물건을 한 개에서 두 개로 바꿔 말하기','관사':'새 물건 두 개를 골라 a와 an을 바꿔 말하기','전치사':'누구와 어디서 했는지 한 가지씩 덧붙이기','주어·대명사':'한 개와 여러 개를 가리켜 이유 문장 만들기','동사·문장 구조':'소유·희망·능력을 구분해 같은 소재로 세 문장 말하기'};
 const diff=(v,b)=>p.ls.length?(v>b?'전주보다 '+(v-b)+'일 증가':v===b?'전주와 동일':'전주보다 '+(b-v)+'일 감소'):'전주 기록 없음';
 const pending=w.ambiguous.length?'<p>토요일 종료 시각 미확인 '+w.ambiguous.length+'건은 제외했습니다.</p>':'';
 if(!w.ls.length)return '<section class="card">선택한 주의 저장 수업이 없어 변화 판단을 보류합니다.'+pending+'</section>';
 return '<section class="card"><h2>한 주의 변화</h2><div class="wgHero"><small>수업 기록이 있는 날 · '+diff(dates.length,prior.length)+'</small><h2>'+dates.length+'일 수업 · '+unique(a.map(e=>e.date)).length+'일 독립 발화 확인</h2><p>'+dates.map(short).join('　')+'</p></div>'+metrics(w,p)+'<p>전주 독립 성공 '+(p.i.total?pct(p.i.rate)+' ('+p.i.counts.independent+'/'+p.i.total+')':'미평가')+'</p><p>처음 혼자 쓴 단어　<b>'+esc(fresh.join(', ')||'확인 기록 없음')+'</b></p><p>이전 주차에서 다시 쓴 단어　<b>'+esc(again.join(', ')||'확인 기록 없음')+'</b></p><small>저장된 독립 발화 기준입니다. 난이도와 도움 정도가 달라지면 성공률도 달라집니다.</small>'+pending+'</section>'+
 '<section class="card"><h2>이번 주에 필요했던 도움</h2>'+distribution(w)+'<details><summary>전주 발화 구성 비교</summary>'+distribution(p)+'</details></section>'+
 '<section class="card"><h2>다시 나온 실수</h2>'+(carry.length?carry.map(g=>'<p><b>'+esc(g.g)+'</b> · 전주 '+g.previous.length+'일 → 이번 주 '+g.dates.length+'일</p>').join(''):'<p>반복을 확인할 교정 기록이 부족합니다.</p>')+'<small>교정 사유를 대표 유형으로 분류한 날짜 수입니다.</small><h3>다음 주 집중 연습</h3><p>'+esc(goal||'지난 수업의 주제를 다른 상황에서 다시 말하기')+'</p><p>'+esc(practice[next]||'소재를 바꿔 한 문장을 힌트 없이 말하기')+'</p><p class="muted">다른 날 다시 시도해 두 번 모두 도움 없이 말할 수 있는지 확인하세요.</p></section>'+
 '<section class="card"><h2>날짜별 학습 포인트</h2>'+w.ls.map(r=>'<details class="weekly-error"><summary>'+short(r.date)+' · '+esc(r.data.actual_topic||'수업 기록')+'</summary><p>'+esc(r.data.grammar)+'</p><p>'+esc(r.data.strengths)+'</p><small>'+esc(r.data.needs)+'</small></details>').join('')+'</section>';
}
export function weeklyView(rows,selected,end,now=Date.now(),page='weekly',filter='all',options={}){
 const latest=latestWeek(now), real=rows.filter(r=>r.kind==='lesson'&&r.date&&!r.is_example&&!r.data?.is_example);
 const earliest=real.map(r=>weekOf(r)).filter(Boolean).sort()[0]||add(latest,-7);
 const first=earliest<add(latest,-7)?earliest:add(latest,-7);
 const weeks=[];for(let d=latest;d>=first;d=add(d,-7))weeks.push(d);
 if(page==='growth'||!weeks.includes(end))end=latest;
 const w=summarizeWeek(real,selected,end),p=summarizeWeek(real,selected,add(end,-7));
 const firstOwn=real.filter(r=>r.child===selected).map(weekOf).filter(d=>d&&d<=latest).sort()[0];
 const history=page==='growth'?weeks.filter(d=>d>=(firstOwn||latest)).reverse().map(d=>summarizeWeek(real,selected,d)):[];
 const old=real.filter(r=>r.child===selected&&weekOf(r)&&weekOf(r)<end);
 const errors=errorRows(w),prev=errorRows(p),groups=unique(errors.map(c=>c.group)).map(g=>({g,dates:unique(errors.filter(c=>c.group===g).map(c=>c.date)),previous:unique(prev.filter(c=>c.group===g).map(c=>c.date))})).sort((a,b)=>b.dates.length-a.dates.length);
 const assessment=rows.filter(r=>r.child===selected&&r.kind==='assessment'&&r.date<end).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 const styles='<style>.wg{overflow-wrap:anywhere}.wgHero{padding:18px;border-radius:16px;background:#132f50;color:white}.wgHero h2,.wgHero p,.wgHero small{color:#fff}.wgHero h2{margin:8px 0;font-size:21px}.wgHero p{font-size:14px;line-height:1.6}.wgScale,.wgStats,.wgRow{display:grid;gap:5px;align-items:center}.wgScale{grid-template-columns:repeat(10,1fr);margin:18px 0}.wgScale span{background:#324e6b;text-align:center;font-weight:700;border-radius:6px;padding:8px 0;font-size:13px}.wgScale .wgTravel{background:#246b72}.wgScale .wgPeak{background:#9beace;color:#143852;outline:2px solid white}.wgRow{grid-template-columns:42px 1fr 22px 1fr 25px;margin:14px 0;font-size:14px}.wgTrack{height:11px;background:#e8edf6;border-radius:5px;overflow:hidden}.wgTrack i{display:block;height:100%;background:#4269ce}.wgTrack:nth-child(4) i{background:#138773}.wgStats{grid-template-columns:repeat(3,1fr)}.wgStats div{padding:10px 6px;background:#f0f5fb;border-radius:10px;text-align:center}.wgStats small{font-size:12px}.wgStats strong{display:block;font-size:21px;margin-top:7px;color:#193f88}.wgWords span{display:inline-block;padding:5px 9px;color:#116956;background:#ebf8f4;margin:3px;border-radius:8px}.wg summary{cursor:pointer}.wg .card{line-height:1.55}.weekly-selector .switch{display:grid;grid-template-columns:repeat(3,1fr);max-width:none}.weekly-selector button{width:100%}.weekly-trend{display:grid;gap:10px}.weekly-legend,.weekly-trend-row{display:grid;grid-template-columns:minmax(85px,1fr) minmax(55px,2fr) 64px 45px;align-items:center;gap:6px;font-size:12px}.weekly-legend{display:flex;justify-content:space-between;color:#64738e}.weekly-trend-row{padding:8px;border-radius:8px}.weekly-selected{background:#edf3ff}.weekly-track{height:12px;background:#e2e7ef;border-radius:6px;display:flex;align-items:center;overflow:hidden}.weekly-track small{padding-left:3px;font-size:10px}.weekly-fill{height:100%;background:#16866e;border-radius:6px;min-width:0}.weekly-stack{display:flex;height:20px;border-radius:8px;overflow:hidden}.weekly-outcomes{margin-top:12px;display:flex;gap:12px;flex-wrap:wrap;font-size:13px}.weekly-outcomes i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.weekly-selector{display:grid;gap:10px}.weekly-selector select{width:100%;max-width:440px;padding:10px;border:1px solid #cfd8e7;border-radius:8px;background:#fff}.weekly-list{padding-left:20px}.weekly-list li{margin:8px 0}.weekly-error{border-top:1px solid #e6eaf4;padding:10px 0}.weekly-error strong{color:#167a64}@media(max-width:400px){.weekly-trend-row{grid-template-columns:85px minmax(35px,1fr) 56px 36px;padding:6px 2px;font-size:11px}}</style>';
 const style=styles+'<style>.en .en-nav.enThree{display:grid;grid-template-columns:1fr 1.25fr 1.65fr;gap:5px}.en .enThree button{padding:11px 3px;font-size:clamp(12px,3vw,15px);white-space:normal;word-break:keep-all}.en .enReading{line-height:1.6;overflow-wrap:anywhere}.enReading summary{cursor:pointer;padding:8px 0}.enReading .en-kpis{grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr))}.enReading .wgHero h2{font-size:clamp(17px,4vw,22px)}.enReading .wgHero small{color:#dcf3ff}.enReading .weekly-selector{margin:12px 0}.enReading article h3{color:#244f98}.enReading .weekly-selector select{font-size:15px}</style>';
 const own=real.filter(r=>r.child===selected).sort((a,b)=>a.date.localeCompare(b.date));
 if(page==='book')return style+expressionBook(own,filter);
 const picker='<div class="weekly-selector"><label>주차 선택<select data-control="weekly-end" aria-label="주차 선택">'+weeks.map(d=>'<option value="'+d+'" '+(d===end?'selected':'')+'>'+d.slice(0,4)+'년 '+period(d)+(d===latest?' · 최근 마감':'')+'</option>').join('')+'</select></label><small>매주 토요일 오전 11시 50분 마감 · 한국시간</small></div>';
 if(page==='growth'&&!firstOwn)return style+'<section class="card">마감된 주차의 수업 기록이 아직 없습니다.</section>';
 if(page==='growth')return style+trends(own,history,options)+growthPanel(real,selected,end,history,options)+'<section class="card"><p class="muted">정식 평가 '+(assessment?esc(assessment.date):'기록 없음')+' · 수업 기록에서 확인한 수행 기준입니다.</p></section>';
 return style+picker+weeklyBrief(w,p,old,groups);
}
