const DAY=86400000,KST=9*3600000,offset=2*3600000+50*60000;
const iso=n=>new Date(n).toISOString().slice(0,10),ms=s=>Date.parse(s+'T00:00:00Z'),add=(s,n)=>iso(ms(s)+n*DAY),cutoff=s=>ms(s)+offset;
const short=s=>s.slice(5).replace('-','/'),sat=s=>add(s,(6-new Date(ms(s)).getUTCDay()+7)%7);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>typeof v==='number'&&Number.isFinite(v);
const round=v=>Math.round(v*10)/10;
const fmt=(v,u='')=>num(v)?round(v)+u:'미측정';
const mean=a=>{const b=a.filter(num);return b.length?round(b.reduce((s,v)=>s+v,0)/b.length):null};
const levels=[['기초 표현','짧은 말로 자기 생각을 표현'],['의견과 이유','의견과 간단한 이유 연결'],['생각 확장','이유·사례를 더해 설명'],['구조적 말하기','핵심·근거·마무리를 갖춰 발표'],['논리적 토론','상대 의견을 듣고 근거로 대응'],['심화 사고 및 설득','여러 관점과 근거로 설득'],['종합 논증','복합 주제에 일관된 논증과 반론']];
const skills={thinking:'사고력',logic:'논리적 구성',point_first:'두괄식',evidence:'근거 제시',question_response:'질문 대응',debate:'토론·설득',emotion:'감정·소통',vocabulary:'어휘·표현',delivery:'전달력',summary:'설명·요약'};
const kpiLabels={point_first:'두괄식',emotion_expression:'감정 표현',evidence:'근거 제시',example:'사례 활용',question_response:'질문 대응',rebuttal:'반론 대응',new_expression:'새 표현',feedback_improvement:'피드백 개선',summary:'설명·요약'};
const support={A:'독립',B:'유도',C:'구조 힌트',D:'예시',E:'따라 말하기'},phase={initial:'최초 답변',retry:'재발표',transfer:'새 주제 응용'};
const card=(title,body)=>'<section class="card"><h2>'+esc(title)+'</h2>'+body+'</section>';
const no='<p class="muted">확인된 기록 없음 · 미측정</p>';
const list=a=>a.length?'<ul>'+a.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':no;
const unique=a=>[...new Set(a.filter(x=>typeof x==='string'&&x.trim()))];
const stat=(n,v,d='')=>'<div class="stat"><small>'+esc(n)+'</small><b>'+esc(v)+'</b><small>'+esc(d)+'</small></div>';
export function latestWeek(now=Date.now()){const s=sat(iso(now+KST));return cutoff(s)>now?add(s,-7):s}
export function weekOf(d,record){if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date))return null;const s=sat(d.date);if(s!==d.date)return s;const t=record(d).timing||d.timing;const end=Date.parse(t?.ended_at);return t?.trusted===true&&Number.isFinite(end)&&iso(end+KST)===d.date?(end<cutoff(s)?s:add(s,7)):null}
const timing=(d,record)=>{const t=record(d).timing||d.timing;return t?.trusted===true&&num(t.active_seconds)&&t.active_seconds>0?t.active_seconds:null};
const init=a=>a.flatMap(d=>(d.answers||[]).filter(x=>x.phase==='initial'&&Object.hasOwn(support,x.assistance)));
const rate=a=>{const b=init(a);return {n:b.length,solo:b.length?round(b.filter(x=>x.assistance==='A').length/b.length*100):null,weighted:b.length?round(b.reduce((s,x)=>s+({A:100,B:80,C:50,D:20,E:0}[x.assistance]),0)/b.length):null}};
const kp=(a,k)=>{let yes=0,n=0;for(const d of a){const v=d.kpis?.[k];if(v&&num(v.success)&&num(v.opportunities)&&v.opportunities>0){yes+=v.success;n+=v.opportunities}}return n?round(yes/n*100):null};
export function speechHistory(ls,record,now=Date.now()){const end=latestWeek(now),first=ls.map(d=>weekOf(d,record)||sat(d.date)).filter(x=>x&&x<=end).sort()[0]||end,start=first<add(end,-7)?first:add(end,-7),out=[];
for(let w=start;w<=end;w=add(w,7)){const a=ls.filter(d=>weekOf(d,record)===w), times=a.map(d=>timing(d,record)).filter(num),r=rate(a),score=a.filter(d=>num(d.overall_score)).at(-1),level=a.filter(d=>num(d.level)).at(-1)?.level;
const sample={end:w,ls:a,ambiguous:ls.filter(d=>!weekOf(d,record)&&(d.date===w||d.date===add(w,-7))),level:level??null,overall:score?.overall_score??null,daily:mean(a.map(d=>d.daily_score)),coverage:score?.coverage??null,solo:r.solo,weighted:r.weighted,n:r.n||null,count:a.length||null,minutes:times.length?round(times.reduce((s,v)=>s+v,0)/60):null,missing:a.length-times.length,done:a.length?a.filter(d=>d.status==='complete').length:null,score};
for(const k of Object.keys(skills))sample['skill_'+k]=a.map(d=>d.skills?.[k]).filter(v=>num(v?.anchor)).at(-1)?.anchor??null;
for(const k of Object.keys(kpiLabels))sample['kpi_'+k]=kp(a,k);
out.push(sample)}return out}
const comparing=(a,b)=>a&&b&&a.schema_version===b.schema_version&&num(a.level)&&a.level===b.level&&num(a.coverage)&&a.coverage===b.coverage&&Object.keys(a.skills||{}).sort().join()===Object.keys(b.skills||{}).sort().join();
const diff=(a,b,u)=>!num(a)||!num(b)?'비교 불가':'전주 대비 '+(a-b>0?'+':'')+round(a-b)+u;
function weekly(history,selected){const w=history.find(x=>x.end===selected)||history.at(-1),p=history[history.indexOf(w)-1],a=w.ls,b=p?.ls||[],good=unique(a.flatMap(d=>d.strengths||[])),weak=unique(a.flatMap(d=>d.weaknesses||[])),past=new Set(b.flatMap(d=>d.weaknesses||[])),repeat=weak.filter(x=>past.has(x)),plan=unique(a.map(d=>d.next_plan)),examples=unique(a.flatMap(d=>d.expressions||[])),ind=init(a).filter(x=>x.assistance==='A');
return card('위클리 선택','<label>마감 주차 <select id="speech-week" style="max-width:100%">'+history.slice().reverse().map(s=>'<option value="'+s.end+'" '+(s.end===w.end?'selected':'')+'>'+short(add(s.end,-7))+' ~ '+short(s.end)+'</option>').join('')+'</select></label><p class="muted">토요일 11:50 마감 · 반영 완료 기록 기준 · 기록 없음은 미수업을 의미하지 않습니다.</p>')+
card('이번 주 학습 현황','<div class="grid">'+stat('반영 수업',a.length?a.length+'회':'기록 없음',a.length?'완료 '+w.done+'회 · 일부 완료 '+(a.length-w.done)+'회':'')+stat('서버 측정 시간',fmt(w.minutes,'분'),w.missing+'회 미측정')+stat('최초 독립 답변율',fmt(w.solo,'%'),(w.n??0)+'개 평가 · '+diff(w.solo,p?.solo,'%p'))+stat('주간 일일 성취도',fmt(w.daily,'점'),'측정 수업 평균')+'</div><p class="muted">'+(w.ambiguous.length?'토요일 종료 시각 불명 '+w.ambiguous.length+'건은 주차 집계 제외. ':'')+(comparing(w.score,p?.score)?diff(w.overall,p.overall,'점'):'종합 점수 변화는 동일 레벨·평가 범위의 비교 자료 부족으로 보류합니다.')+'</p>')+
card('구체적인 학습 성과',list(good)+'<h3>스스로 답한 사례</h3>'+list(ind.slice(0,5).map(x=>x.answer))+'<h3>수업에서 다룬 표현</h3>'+list(examples))+
card('취약 영역과 반복 실수',list(weak)+'<h3>전주에도 같은 내용으로 기록된 취약점</h3>'+list(repeat)+'<p class="muted">같은 문구의 실제 기록만 반복으로 표시합니다.</p>')+
card('다음 주 커리큘럼 보완',list(plan)+'<p class="muted">기록에 없는 계획은 추정하지 않습니다. 다음 수업에서는 기존 피드백을 복습한 뒤 다른 주제로 독립 답변을 재확인하세요.</p>')+
card('주간 수업 목록',a.length?a.slice().reverse().map(d=>'<div class="item"><b>'+esc(d.date+' · '+d.topic)+'</b><p>'+esc(d.status==='complete'?'완료':'일부 완료')+' · 성취 '+fmt(d.daily_score,'점')+' · 평가 범위 '+fmt(d.coverage,'%')+'</p></div>').join(''):no)}
function singleTrend(samples,key,label,unit,color,id,limit){
 const points=samples.map(s=>s[key]),known=points.filter(v=>v!=null);
 const max=limit||Math.max(2,Math.ceil(Math.max(0,...known)/2)*2);
 const x=i=>points.length===1?150:40+i*238/(points.length-1),y=v=>135-v/max*108;
 const latest=points.at(-1),prior=points.at(-2),diff=latest==null||prior==null||(key==='overall'&&!comparing(samples.at(-1)?.score,samples.at(-2)?.score))?null:Math.round((latest-prior)*10)/10;
 const fmt=v=>v==null?'—':v+unit;
 const meaning=unit==='단계'?'<small class="stageMeaning">'+(latest==null?'아직 평가 기록 없음':esc(levels[latest-1]?.join(' · ')||'단계 기준 확인 필요'))+'</small>':'';
 const ticks=limit===7?[0,1,4,7]:limit===4?[0,2,4]:[0,max/2,max];
 let svg='<svg viewBox="0 0 300 171" role="img" aria-label="'+label+' · 전체 '+points.length+'주"><defs><linearGradient id="'+id+'" x2="0" y2="1"><stop stop-color="'+color+'" stop-opacity=".32"/><stop offset="1" stop-color="'+color+'" stop-opacity="0"/></linearGradient></defs>';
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

const defs=[['level','종합 스피치 단계','단계',7],['overall','종합 역량','점',100],['solo','최초 독립 답변율','%',100],['skill_thinking','사고력','점',4],['skill_logic','논리적 구성','점',4],['skill_evidence','근거 제시','점',4],['skill_question_response','질문 대응','점',4],['daily','일일 성취도 평균','점',100],['weighted','가중 독립성','%',100],...Object.entries(skills).filter(([k])=>!['thinking','logic','evidence','question_response'].includes(k)).map(([k,n])=>['skill_'+k,n,'점',4]),...Object.entries(kpiLabels).map(([k,n])=>['kpi_'+k,n+' 성공률','%',100]),['coverage','종합 평가 범위','%',100],['count','수업 횟수','회'],['minutes','서버 학습 시간','분'],['done','완료 수업','회'],['n','최초 평가 답변','개']];
function growth(h){const cards=defs.map(([k,n,u,l],i)=>singleTrend(h,k,n,u,['#61a9ff','#ff87ae','#65e3c2'][i%3],'speechPlot'+i,l));return "<style>.growthAll{margin-top:16px;container-type:inline-size}.growthAll .gg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:14px 0}.growthAll .growthMini{min-width:0;padding:16px 0 6px;color:#eff5ff;background:radial-gradient(circle at 95% 0,#536cff20,transparent 42%),linear-gradient(135deg,#172a4c,#14203a 55%,#251b40);border:1px solid #314263;border-radius:20px;overflow:hidden}.en .growthMini h3,.growthMini strong,.growthMini small{display:block;padding:0 14px;margin:0}.en .growthMini h3{font-size:16px;color:#eef4ff}.growthMini strong{font-size:26px;font-variant-numeric:tabular-nums}.growthMini small{color:#c4d2e9;font-size:13px}.growthMini .stageMeaning{font-size:14px;font-weight:650;color:#e9f2ff;line-height:1.45;word-break:keep-all;min-height:2.9em;margin:4px 0 5px}.growthAll .stageGuide{background:#fff;border:1px solid #dbe4ef;border-radius:12px;padding:4px 12px;margin:12px 0}.stageGuide summary{color:#244f98;font-weight:650}.stageGuide p{margin:8px 0;line-height:1.45}.en .growthMini svg{display:block;width:100%;max-width:100%;min-width:0;height:auto;font-size:15px;margin-top:8px}.ggTable{overflow:auto;max-height:420px}.ggTable table{white-space:nowrap;font-size:13px;border-collapse:separate;border-spacing:0}.ggTable th,.ggTable td{padding:8px;text-align:right;background:white}.ggTable tr>*:first-child{position:sticky;left:0;background:#eef3ff;z-index:1}.ggTable th{position:sticky;top:0;background:#eef3ff;z-index:2}.ggTable thead th:first-child{z-index:3}@container(max-width:680px){.growthAll .gg{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.en .growthMini h3{font-size:14px}.en .growthMini svg{font-size:18px}.growthAll .growthMini{border-radius:15px}.growthMini strong{font-size:22px}.growthMini small{font-size:11px}.growthMini .stageMeaning{font-size:12px}.en .growthMini h3,.growthMini strong,.growthMini small{padding:0 9px}}</style>"+'<section class="growthAll"><h2>전체 주차 성장 추이</h2><p class="muted">'+add(h[0].end,-7)+' ~ '+h.at(-1).end+' · 토요일 11:50 마감</p><p class="muted">최근 마감 주 기준 수치입니다. 미측정 주는 비워 둡니다. 영역 점수는 기록된 0~4점 앵커만 표시하며, 현재 수치의 높고 낮음이 곧 실력의 변화라는 뜻은 아닙니다.</p><div class="stageGuide"><details><summary>Lv1~7 단계 및 평가 기준</summary>'+levels.map(([n,t],i)=>'<p><b>Lv.'+(i+1)+' · '+esc(n)+'</b> — '+esc(t)+'</p>').join('')+'<p>공식 기록된 레벨만 표시합니다. 단계는 스스로 표현하는 수준을 이해하기 위한 안내이며, 숫자를 임의 산정하지 않습니다. 독립 답변은 최초 A 답변 / 평가된 최초 답변입니다. 가중 독립성 A/B/C/D/E = 100/80/50/20/0. 종합 및 영역은 주간 마지막 측정치입니다. 종합 점수 비교는 평가 조건이 동일할 때만 의미가 있습니다.</p></details></div><div class="gg">'+cards.slice(0,9).join('')+'</div><details class="card"><summary>영역별 · 성공률 · 학습량 추가 그래프</summary><div class="gg">'+cards.slice(9).join('')+'</div></details><details class="card"><summary>전체 주차별 수치표</summary><div class="ggTable"><table><thead><tr><th>마감일</th>'+defs.map(d=>'<th>'+esc(d[1])+'</th>').join('')+'</tr></thead><tbody>'+h.slice().reverse().map(s=>'<tr><td>'+s.end+'</td>'+defs.map(([k,n,u])=>'<td>'+(s[k]==null?'—':fmt(s[k],u))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details></section>'}
function content(ls){return card('수업 중 주요 발표·표현','<p class="muted">실제 반영된 발화, 재발표, 새 주제 응용 및 피드백을 구분합니다.</p>'+(ls.length?ls.slice().reverse().map(d=>'<details class="item"><summary>'+esc(d.date+' · '+d.topic)+'</summary><h3>새 표현</h3>'+list(unique(d.expressions||[]))+'<h3>복습</h3>'+list(unique(d.review||[]))+'<h3>질문 · 실제 답변 · 교정</h3>'+((d.answers||[]).length?d.answers.map(x=>'<div class="item"><b>'+esc(x.question)+'</b><p>'+esc(x.answer)+'</p><small>'+esc((phase[x.phase]||'구분 미기록')+' · '+(support[x.assistance]||'도움 미기록'))+'</small>'+(x.feedback?'<p>피드백: '+esc(x.feedback)+'</p>':'')+'</div>').join(''):no)+'</details>').join(''):no))}
export function speechView(ls,record,page,selected,now=Date.now()){const h=speechHistory(ls,record,now);return page===0?weekly(h,selected):page===1?growth(h):content(ls)}
