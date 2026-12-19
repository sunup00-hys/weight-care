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
function chartSampleIndices(points,key=''){
 const n=points.length;if(!n)return [];
 return Array.from({length:Math.min(6,n)},(_,i)=>Math.round(i*(n-1)/Math.max(1,Math.min(6,n)-1)));
}
function trendSVG(data,selected,id,title,unit,fixed){
 if(!selected.length)return '<p class="muted">측정된 항목을 선택하세요.</p>';
 const n=selected.length,L=56,R=513,W=555,T=78,B=276,H=380,axisMid=(L+R)/2,step=fixed?fixed/5:Math.max(1,Math.ceil(Math.max(...selected.flatMap(s=>s.points.map(p=>p.value)))/5)),plan=[{side:'left',unit,metrics:selected,axis:{lo:0,hi:step*5,step,precision:0}}];
 const x=slot=>data.dates.length<2?axisMid:L+22+slot*(R-L-44)/(data.dates.length-1),axes=selected.map(metric=>{const group=plan.find(g=>g.metrics.some(m=>m.id===metric.id));return {...metric,axis:group.axis,side:group.side}}),y=(v,axis)=>B-(v-axis.lo)/(axis.hi-axis.lo)*(B-T);
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" style="min-width:0;max-width:100%" role="img" aria-label="'+esc(title)+' · '+n+'개 항목 · '+plan.length+'개 Y축" data-plot-left="'+L+'" data-plot-right="'+R+'" data-plot-top="'+T+'" data-plot-bottom="'+B+'"><defs><linearGradient id="'+id+'Bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#172a4c"/><stop offset=".55" stop-color="#14203a"/><stop offset="1" stop-color="#251b40"/></linearGradient><filter id="'+id+'Glow"><feGaussianBlur stdDeviation="5"/></filter></defs><rect width="'+W+'" height="'+H+'" rx="23" fill="url(#'+id+'Bg)"/><circle cx="'+(W-100)+'" cy="18" r="110" fill="#536cff" opacity=".07"/><text x="27" y="30" font-size="14" font-weight="800" fill="#f1f5ff">'+esc(title)+'</text>';

 axes.forEach((metric,index)=>{
  if(fixed!==10||index)return;const ref={lo:4,hi:6,label:'여행 요청'};
  const low=ref.lo??metric.axis.lo,high=ref.hi??metric.axis.hi,top=y(high,metric.axis),bottom=y(low,metric.axis);
  svg+='<g data-en-reference="'+metric.id+'" data-reference-side="'+metric.side+'"><title>'+esc(metric.label+' · 참고범위 '+ref.label+' '+metric.unit)+'</title><rect data-reference-band="'+metric.id+'" x="'+L+'" y="'+top+'" width="'+(R-L)+'" height="'+Math.max(0,bottom-top)+'" fill="#56cbaa" opacity="'+(n===1?'.20':'.09')+'"/>';
  for(const value of [ref.lo,ref.hi].filter(v=>v!==null)){
   const yy=y(value,metric.axis);svg+='<line data-reference-bound="'+metric.id+'" data-reference-value="'+value+'" x1="'+L+'" x2="'+R+'" y1="'+yy+'" y2="'+yy+'" stroke="'+(n===1?'#72d9b8':metric.color)+'" stroke-opacity=".8" stroke-width="1" stroke-dasharray="'+(index%2?'3 5':'6 4')+'"/>';
  }
  svg+='</g>';
 });
 for(let tick=0;tick<=5;tick++){const yy=T+(B-T)*tick/5;svg+='<line x1="'+L+'" x2="'+R+'" y1="'+yy+'" y2="'+yy+'" stroke="#b7c9e8" stroke-opacity=".14" stroke-dasharray="4 6"/>'}
 plan.forEach(group=>{const right=group.side==='right',xx=right?R:L,anchor=right?'start':'end',tx=xx+(right?8:-8),axis=group.axis,color=right?'#f6aa85':'#b7c9e8';svg+='<g data-eng-axis="'+group.side+'" data-axis-side="'+group.side+'"><line x1="'+xx+'" x2="'+xx+'" y1="'+T+'" y2="'+B+'" stroke="'+color+'" stroke-opacity=".65"/><text x="'+xx+'" y="55" text-anchor="'+(right?'end':'start')+'" font-size="14" font-weight="750" fill="'+color+'">'+esc((right?'오른쪽 · ':'왼쪽 · ')+group.unit)+'</text>';for(let value=axis.lo;value<=axis.hi+axis.step/10;value+=axis.step){const yy=y(value,axis);svg+='<line x1="'+(xx-3)+'" x2="'+(xx+3)+'" y1="'+yy+'" y2="'+yy+'" stroke="'+color+'"/><text x="'+tx+'" y="'+(yy+4)+'" text-anchor="'+anchor+'" font-size="14" fill="'+color+'">'+value.toFixed(axis.precision)+'</text>'}svg+='</g>'});
 data.dates.forEach((d,slot)=>{const xx=x(slot),label=d.label;svg+='<line x1="'+xx+'" x2="'+xx+'" y1="'+T+'" y2="'+B+'" stroke="#b7c9e8" stroke-opacity=".09"/><text data-eng-date="'+esc(d.day||d.label)+'" x="'+xx+'" y="306" text-anchor="middle" font-size="14" fill="#c0cce5">'+(chartSampleIndices(data.dates).includes(slot)?esc(label):'')+'</text>'});
 axes.forEach(metric=>{const runs=[];for(const p of metric.points){if(!runs.length||runs.at(-1).at(-1).slot+1!==p.slot)runs.push([]);runs.at(-1).push(p)}runs.forEach((run,j)=>{const points=run.map(p=>[x(p.slot),y(p.value,metric.axis)]);let path=points.length?'M '+points[0][0]+' '+points[0][1]:'';for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],mid=(a[0]+b[0])/2;path+=' C '+mid+' '+a[1]+' '+mid+' '+b[1]+' '+b[0]+' '+b[1]}if(points.length>1){const fade=id+metric.id+j+'Fade';svg+='<defs><linearGradient id="'+fade+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="'+metric.color+'" stop-opacity="'+(n>2?'.10':'.24')+'"/><stop offset="1" stop-color="'+metric.color+'" stop-opacity="0"/></linearGradient></defs><path d="'+path+' L '+points.at(-1)[0]+' '+B+' L '+points[0][0]+' '+B+' Z" fill="url(#'+fade+')"/><path d="'+path+'" fill="none" stroke="'+metric.color+'" stroke-width="9" opacity=".2" filter="url(#'+id+'Glow)"/><path data-eng-series="'+metric.id+'" data-axis-side="'+metric.side+'" d="'+path+'" fill="none" stroke="'+metric.color+'" stroke-width="3.7" stroke-linecap="round"/>'}run.forEach((p,i)=>{const [xx,yy]=points[i];svg+='<circle cx="'+xx+'" cy="'+yy+'" r="9" fill="'+metric.color+'" opacity=".18"/><circle data-series="eng-'+metric.id+'" data-eng-point="'+metric.id+'" cx="'+xx+'" cy="'+yy+'" r="5.4" fill="#18243f" stroke="'+metric.color+'" stroke-width="3"><title>'+esc(metric.label+' · '+p.label+' · '+p.value+(unit==='%'?'%':''))+'</title></circle>'})})});
 svg+='<text x="'+axisMid+'" y="342" text-anchor="middle" font-size="14" fill="#b7c9e8">주차 마감일 · '+(fixed===10?'민트색 영역은 여행 요청 4~6단계':'단위 '+unit)+'</text><text x="'+axisMid+'" y="364" text-anchor="middle" font-size="13" fill="#aebfdf">측정 기록이 없는 주는 비워 둡니다</text></svg>';return svg;
}
export function decorateGrowth(root){for(const svg of root.querySelectorAll('.egPlot svg')){
 svg.querySelector('[data-value-labels]')?.remove();const ns='http://www.w3.org/2000/svg',groups=new Map(),height=Number(svg.viewBox.baseVal.height)||360,compact=height<250,L=Number(svg.dataset.plotLeft??(compact?48:55)),R=Number(svg.dataset.plotRight??(compact?450:475)),T=Number(svg.dataset.plotTop??(compact?18:60)),B=Number(svg.dataset.plotBottom??(compact?145:273));
 for(const circle of svg.querySelectorAll('circle')){const title=circle.querySelector('title')?.textContent;if(!title)continue;const last=title.match(/(\d+(?:\.\d+)?%?)$/);if(!last)continue;const color=circle.getAttribute('stroke')||circle.getAttribute('fill')||'#e5edff',key=(circle.dataset.series||color)+(title.includes('BMI')?'BMI':''),p={x:Number(circle.getAttribute('cx')),y:Number(circle.getAttribute('cy')),label:last[1],color,title};if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 const candidates=[];for(const [key,points] of groups){for(const index of chartSampleIndices(points,key))candidates.push({...points[index],key,index:index+1,mandatory:index===0||index===points.length-1})}
 candidates.sort((a,b)=>Number(b.mandatory)-Number(a.mandatory));const placed=[],g=document.createElementNS(ns,'g');g.setAttribute('data-value-labels','');g.setAttribute('pointer-events','none');
 for(const p of candidates){const font=15,w=Math.max(24,p.label.length*font*.6)+8,h=font+6;let best=null,bestCost=Infinity;
 const offsets=[-17,23,-36,42,-55,61,-74,80,...Array.from({length:Math.max(1,Math.floor((B-T-h)/(h+4)))},(_,i)=>T+h+i*(h+4)-p.y)];for(const dy of offsets)for(const dx of [0,w*.6,-w*.6,w,-w,w*1.6,-w*1.6]){const cx=Math.max(L+w/2,Math.min(R-w/2,p.x+dx)),cy=Math.max(T+h,Math.min(B-2,p.y+dy)),box={left:cx-w/2,right:cx+w/2,top:cy-h,bottom:cy+3};const overlap=placed.reduce((sum,b)=>sum+Math.max(0,Math.min(box.right,b.right)-Math.max(box.left,b.left))*Math.max(0,Math.min(box.bottom,b.bottom)-Math.max(box.top,b.top)),0),pointHits=[...groups.values()].flat().filter(q=>q.x>box.left-3&&q.x<box.right+3&&q.y>box.top-3&&q.y<box.bottom+3).length,cost=overlap*1000000+pointHits*300+Math.abs(dy)+Math.abs(dx)*.4;if(cost<bestCost){bestCost=cost;best={cx,cy,box,overlap}}}
 if(!best)continue;placed.push(best.box);if(Math.abs(best.cy-p.y)>30||Math.abs(best.cx-p.x)>25){const line=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:p.x,y1:p.y,x2:best.cx,y2:best.cy-5,stroke:p.color,'stroke-opacity':'.5','stroke-width':'1'}))line.setAttribute(k,v);g.appendChild(line)}
 const text=document.createElementNS(ns,'text');for(const [k,v] of Object.entries({x:best.cx,y:best.cy,'text-anchor':'middle','font-size':font,'font-weight':'750',fill:p.color,stroke:'#14203a','stroke-width':'3','paint-order':'stroke','stroke-linejoin':'round','data-value-label':p.mandatory?'endpoint':'sample','data-label-series':p.key,'data-point-index':p.index}))text.setAttribute(k,v);text.textContent=p.label;g.appendChild(text);
 }
 svg.appendChild(g);
}}
function trends(own,history,options){
 const {span=12,hidden=[],prefix='growth'}=options;
 const samples=history.slice(-span).map(w=>{
 const all=own.filter(r=>weekOf(r)<=w.end),recent=evidence(all.filter(r=>weekOf(r)>add(w.end,-28))),week=evidence(w.ls);
 const words=new Map();
 for(const s of evidence(all))for(const t of s.words){if(!words.has(t))words.set(t,new Set());words.get(t).add(s.date)}
 const levels=ladder.map((_,i)=>unique(recent.filter(s=>s.level===i+1).map(s=>s.date)).length);
 const rate=k=>w.i.total?Math.round(w.i.counts[k]*1000/w.i.total)/10:null;
 const record=w.ls.length>0;
 return {end:w.end,level:Math.max(...week.map(s=>s.level),0)||null,confirmed:w.i.total?levels.findLastIndex(n=>n>=2)+1||null:null,
 totalWords:w.i.total?words.size:null,weekWords:w.i.total?unique(week.flatMap(s=>s.words)).length:null,reuse:w.i.total?[...words.values()].filter(d=>d.size>=2).length:null,
 solo:w.i.rate,repeat:rate('repeat'),help:w.i.total?Math.round((w.i.counts.hint+w.i.counts.explanation)*1000/w.i.total)/10:null,
 attempts:w.i.total||null,correct:w.i.total?w.i.counts.independent:null,
 count:record?w.ls.length:null,days:record?unique(w.ls.map(r=>r.date)).length:null,done:record?w.completed:null,
 minutes:w.t.sum==null?null:Math.round(w.t.sum/6)/10,unknown:w.t.unknown};
 });
 const sections=[
 ['실전 말하기 단계','단계',10,[['level','주간 최고'],['confirmed','4주 내 재확인']],'재확인은 해당 주까지 4주 안에 서로 다른 날에 두 번 이상 해낸 최고 단계입니다.'],
 ['혼자 사용한 단어','개',0,[['totalWords','누적 단어'],['weekWords','주간 단어'],['reuse','여러 날 사용한 누적 단어']],'한 주의 사용량과 누적 어휘를 구분해 보세요.'],
 ['문장을 만드는 방식','%',100,[['solo','독립 성공'],['repeat','따라 말하기'],['help','힌트·설명 후']],'평가 문장 전체가 기준입니다. 미완성도 분모에 포함됩니다.'],
 ['문장 연습량','문장',0,[['attempts','평가 문장'],['correct','독립 성공']],'평가 기회가 늘면서 혼자 만든 문장도 늘었는지 확인하세요.'],
 ['수업 기록','회·일',0,[['count','수업 횟수'],['days','수업한 날'],['done','완료 수업']],'중단된 수업도 횟수와 수업일에 포함합니다.'],
 ['학습 시간','분',0,[['minutes','서버 측정 시간']],'측정된 시간만 합산합니다. 선택 기간에 시간 미확인 수업 '+samples.reduce((n,s)=>n+s.unknown,0)+'회.']
 ];
 const css='<style>.egButtons{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.en .egButtons button{display:flex;align-items:center;gap:7px;background:#eef1f9;color:#53617b;border:1px solid #dce3ee;font-size:14px;min-height:44px;padding:10px 12px;border-radius:12px}.egButtons i{width:10px;height:10px;border-radius:50%;background:var(--dot);flex:none}.en .egButtons button[aria-pressed=true]{background:#405cc4;color:white;border-color:#405cc4;box-shadow:0 3px 9px #405cc42b}.egButtons button:disabled{opacity:.5}.egPlot{background:#14203a;border:1px solid #314263;border-radius:22px;overflow:hidden}.egPlot svg{display:block;width:100%;height:auto}.egPlot p{color:#d3dff7;padding:20px}.egValues{display:flex;flex-wrap:wrap;gap:14px;margin:14px 0}.egValues b{display:block;font-size:21px}.egValues small{color:#61728c}.egData{overflow:auto}.egData table{width:100%;min-width:300px;font-size:13px}.egData td,.egData th{text-align:right;padding:8px 4px}.egData td:first-child{white-space:nowrap}</style>';
 return css+'<div class="egButtons" aria-label="그래프 기간">'+[4,8,12].map(n=>'<button type="button" data-span="'+n+'" aria-pressed="'+(span===n)+'">'+n+'주</button>').join('')+'</div>'+sections.map(([title,unit,fixed,defs,note],idx)=>{
 const series=defs.map(([id,label],i)=>({id,label,unit,color:['#61a9ff','#ff719d','#56cbaa'][i],points:samples.flatMap((s,slot)=>s[id]==null?[]:[{slot,value:s[id],label:short(s.end)}])}));
 const selected=series.filter(m=>m.points.length&&!hidden.includes(m.id));
 const controls=series.map(m=>'<button type="button" data-line="'+m.id+'" aria-pressed="'+selected.includes(m)+'" '+(!m.points.length?'disabled':'')+'><i style="--dot:'+m.color+'"></i>'+m.label+(!m.points.length?' · 미기록':'')+'</button>').join('');
 const values=selected.map(m=>{let v=samples.at(-1)[m.id],last=samples.at(-2)?.[m.id],diff=v!=null&&last!=null?Math.round((v-last)*10)/10:null;
 return '<div><small>'+m.label+'</small><b>'+(v==null?'—':v+(unit==='회·일'?m.id==='days'?'일':'회':unit))+'</b><small>'+(diff==null?'전주 비교 불가':diff===0?'전주와 동일':'전주 대비 '+(diff>0?'+':'')+diff+(unit==='%'?'%p':''))+'</small></div>'}).join('');
 const table='<details><summary>주차별 수치 보기</summary><div class="egData"><table><thead><tr><th>마감일</th>'+series.map(m=>'<th>'+m.label+'</th>').join('')+'</tr></thead><tbody>'+samples.slice().reverse().map(s=>'<tr><td>'+s.end+'</td>'+series.map(m=>'<td>'+(s[m.id]??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
 return '<section class="card"><h2>'+title+'</h2><div class="egButtons">'+controls+'</div><div class="egValues">'+values+'</div><div class="egPlot">'+(selected.length?trendSVG({dates:samples.map(s=>({label:short(s.end)}))},selected,prefix+'Trend'+idx,title,unit,fixed):'<p>'+(series.some(m=>m.points.length)?'위에서 표시할 항목을 선택하세요.':'이 기간에 측정된 기록이 없습니다.')+'</p>')+'</div><p class="muted">'+note+'</p>'+table+'</section>';
 }).join('');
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
 return '<div class="wg"><section class="card"><h2>'+learners[selected]+' · 혼자 할 수 있는 영어</h2><div class="wgHero"><div><small>최근 4주 관찰 최고 단계</small><h2>'+(high?high+' / 10 · '+ladder[high-1][0]:'판단 자료 부족')+'</h2>'+(high?'<p>'+esc(sample.text)+' <small>· '+short(sample.date)+'</small></p>':'')+'</div><div class="wgScale">'+ladder.map((l,i)=>'<span class="'+(high===i+1?'wgPeak':i>=3&&i<=5?'wgTravel':'')+'">'+(i+1)+'</span>').join('')+'</div><p>다른 날에도 확인한 최고 단계 <b>'+(stable?stable+'단계':'재확인 필요')+'</b></p><p>여행 요청 4~6단계 · '+(requests.length?esc(requests.at(-1).text)+' ('+short(requests.at(-1).date)+')':'독립 요청 기록 미확인')+'</p></div><p class="muted">가족용 관찰 기준입니다. 최고 단계는 한 번이라도 혼자 해낸 과제이며, 같은 단계를 2일 이상 수행하면 재확인으로 표시합니다. 미평가는 실패를 뜻하지 않습니다.</p><details><summary>1~10단계 기준과 평가 방법</summary>'+ladder.map(([n,t],i)=>'<p><b>'+(i+1)+' · '+n+'</b><br>'+t+'</p>').join('')+'<p>평가 대상인 독립 발화만 봅니다. 1~5는 일부 영어 문장 패턴을 자동 분류한 참고치입니다. 6 이상은 수업 평가 근거에 [실전 6]처럼 단계와 대화 근거가 기록된 경우만 표시합니다. 이 기록은 자동 분류보다 우선합니다. 인식하지 못한 표현과 연습·따라 말하기는 단계 판단에서 제외합니다.</p></details></section>'+
 '<section class="card"><h2>혼자 사용한 단어</h2><div class="wgStats">'+[['누적 사용',words.length],['최근 4주',vocab(recent).length],['다른 날 재사용',reused.length]].map(([n,v])=>'<div><small>'+n+'</small><strong>'+(v==='—'?v:v+'개')+'</strong></div>').join('')+'</div><p class="wgWords">'+chip(reused.slice(0,10))+'</p><details><summary>단어 목록과 집계 기준</summary><h3>다른 날에도 사용</h3><p class="wgWords">'+chip(reused)+'</p><h3>누적 사용</h3><p class="wgWords">'+chip(words)+'</p><p>선택 주까지 독립 문장에서 사용한 영어 단어의 서로 다른 표기 수입니다. 대명사·관사 등 일부 기능어를 제외하며 이름과 활용형이 포함될 수 있습니다. 다른 날 재사용은 2일 이상 등장한 단어입니다. 전체 어휘력이나 암기량을 뜻하지 않습니다.</p></details></section>'+
 trends(own,history,options)+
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
 if(!weeks.includes(end))end=latest;
 const w=summarizeWeek(real,selected,end),p=summarizeWeek(real,selected,add(end,-7));
 const history=weeks.filter(d=>d<=end).slice(0,12).reverse().map(d=>summarizeWeek(real,selected,d));
 const old=real.filter(r=>r.child===selected&&weekOf(r)&&weekOf(r)<end);
 const errors=errorRows(w),prev=errorRows(p),groups=unique(errors.map(c=>c.group)).map(g=>({g,dates:unique(errors.filter(c=>c.group===g).map(c=>c.date)),previous:unique(prev.filter(c=>c.group===g).map(c=>c.date))})).sort((a,b)=>b.dates.length-a.dates.length);
 const assessment=rows.filter(r=>r.child===selected&&r.kind==='assessment'&&r.date<end).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 const styles='<style>.wg{overflow-wrap:anywhere}.wgHero{padding:18px;border-radius:16px;background:#132f50;color:white}.wgHero h2,.wgHero p,.wgHero small{color:#fff}.wgHero h2{margin:8px 0;font-size:21px}.wgHero p{font-size:14px;line-height:1.6}.wgScale,.wgStats,.wgRow{display:grid;gap:5px;align-items:center}.wgScale{grid-template-columns:repeat(10,1fr);margin:18px 0}.wgScale span{background:#324e6b;text-align:center;font-weight:700;border-radius:6px;padding:8px 0;font-size:13px}.wgScale .wgTravel{background:#246b72}.wgScale .wgPeak{background:#9beace;color:#143852;outline:2px solid white}.wgRow{grid-template-columns:42px 1fr 22px 1fr 25px;margin:14px 0;font-size:14px}.wgTrack{height:11px;background:#e8edf6;border-radius:5px;overflow:hidden}.wgTrack i{display:block;height:100%;background:#4269ce}.wgTrack:nth-child(4) i{background:#138773}.wgStats{grid-template-columns:repeat(3,1fr)}.wgStats div{padding:10px 6px;background:#f0f5fb;border-radius:10px;text-align:center}.wgStats small{font-size:12px}.wgStats strong{display:block;font-size:21px;margin-top:7px;color:#193f88}.wgWords span{display:inline-block;padding:5px 9px;color:#116956;background:#ebf8f4;margin:3px;border-radius:8px}.wg summary{cursor:pointer}.wg .card{line-height:1.55}.weekly-selector .switch{display:grid;grid-template-columns:repeat(3,1fr);max-width:none}.weekly-selector button{width:100%}.weekly-trend{display:grid;gap:10px}.weekly-legend,.weekly-trend-row{display:grid;grid-template-columns:minmax(85px,1fr) minmax(55px,2fr) 64px 45px;align-items:center;gap:6px;font-size:12px}.weekly-legend{display:flex;justify-content:space-between;color:#64738e}.weekly-trend-row{padding:8px;border-radius:8px}.weekly-selected{background:#edf3ff}.weekly-track{height:12px;background:#e2e7ef;border-radius:6px;display:flex;align-items:center;overflow:hidden}.weekly-track small{padding-left:3px;font-size:10px}.weekly-fill{height:100%;background:#16866e;border-radius:6px;min-width:0}.weekly-stack{display:flex;height:20px;border-radius:8px;overflow:hidden}.weekly-outcomes{margin-top:12px;display:flex;gap:12px;flex-wrap:wrap;font-size:13px}.weekly-outcomes i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px}.weekly-selector{display:grid;gap:10px}.weekly-selector select{width:100%;max-width:440px;padding:10px;border:1px solid #cfd8e7;border-radius:8px;background:#fff}.weekly-list{padding-left:20px}.weekly-list li{margin:8px 0}.weekly-error{border-top:1px solid #e6eaf4;padding:10px 0}.weekly-error strong{color:#167a64}@media(max-width:400px){.weekly-trend-row{grid-template-columns:85px minmax(35px,1fr) 56px 36px;padding:6px 2px;font-size:11px}}</style>';
 const style=styles+'<style>.en .en-nav.enThree{display:grid;grid-template-columns:1fr 1.25fr 1.65fr;gap:5px}.en .enThree button{padding:11px 3px;font-size:clamp(12px,3vw,15px);white-space:normal;word-break:keep-all}.en .enReading{line-height:1.6;overflow-wrap:anywhere}.enReading summary{cursor:pointer;padding:8px 0}.enReading .en-kpis{grid-template-columns:repeat(auto-fit,minmax(min(155px,100%),1fr))}.enReading .wgHero h2{font-size:clamp(17px,4vw,22px)}.enReading .wgHero small{color:#dcf3ff}.enReading .weekly-selector{margin:12px 0}.enReading article h3{color:#244f98}.enReading .weekly-selector select{font-size:15px}</style>';
 const own=real.filter(r=>r.child===selected).sort((a,b)=>a.date.localeCompare(b.date));
 if(page==='book')return style+expressionBook(own,filter);
 const picker='<div class="weekly-selector"><label>'+(page==='weekly'?'주차 선택':'성장 기준 주차')+'<select data-control="weekly-end" aria-label="주차 선택">'+weeks.map(d=>'<option value="'+d+'" '+(d===end?'selected':'')+'>'+d.slice(0,4)+'년 '+period(d)+(d===latest?' · 최근 마감':'')+'</option>').join('')+'</select></label><small>매주 토요일 오전 11시 50분 마감 · 한국시간</small></div>';
 if(page==='growth')return style+picker+growthPanel(real,selected,end,history,options)+'<section class="card"><p class="muted">정식 평가 '+(assessment?esc(assessment.date):'기록 없음')+' · 수업 기록에서 확인한 수행 기준입니다.</p></section>';
 return style+picker+weeklyBrief(w,p,old,groups);
}
