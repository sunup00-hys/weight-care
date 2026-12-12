const prefix='english-session-v1 ';
export const target=child=>child==='chaewon'?900:1200;
export function session(r){
 const d=r.data,s=d.duration_evidence;
 if(!s?.startsWith(prefix))return null;
 try{
  const m=JSON.parse(s.slice(prefix.length));
  if(m.target!==target(r.child)||!['learner_stop','connection_lost','target_reached'].includes(m.reason)||!Number.isInteger(m.paused)||m.paused<0)return null;
  if(m.active!==null){
   const total=(Date.parse(d.ended_at)-Date.parse(d.started_at))/1000;
   if(!Number.isFinite(total)||!Number.isInteger(m.active)||m.active<0||Math.abs(total-m.paused-m.active)>2||m.uncertain||m.reason==='connection_lost')return null;
  }
  return m;
 }catch{return null}
}
export const seconds=r=>session(r)?.active??null;
export const duration=n=>n==null?'미측정':Math.floor(n/60)+'분'+(n%60?' '+n%60+'초':'');
export function stats(rows){
 const measured=rows.filter(r=>seconds(r)!=null);
 const hit=measured.filter(r=>seconds(r)>=target(r.child)&&session(r).reason==='target_reached').length;
 return {sum:measured.length?measured.reduce((a,r)=>a+seconds(r),0):null,n:measured.length,hit,unknown:rows.length-measured.length}
}
export function dailyChecks(rows){
 return rows.filter(r=>r.kind==='lesson'&&r.child!=='youngsun').map(r=>{
 const d=r.data,attempts=d.sentences.filter(s=>s.eligible),done=d.completion==='completed'&&stats([r]).hit&&new Set(attempts.map(s=>s.sentence_id||s.text)).size>=3&&attempts.some(s=>s.outcome==='independent')&&d.content.trim()&&d.next_topic.trim();
 return {child:r.child,recorded_on:r.date,measured:seconds(r)!=null,status:done?'done':'pending'}
 })
}
export function overviewTime(rows,child,today,addDays,kpi){
 const recent=n=>stats(rows.filter(r=>r.date>=addDays(today,1-n)&&r.date<=today));
 const t=recent(1),s=stats(rows),completed=rows.filter(r=>r.data.completion==='completed').length;
 return '<section class="card"><h2>서버 확인 학습 시간</h2><div class="en-kpis en-primary-kpis">'+
 kpi('오늘 · 목표 '+target(child)/60+'분',duration(t.sum),t.hit?'목표 달성':t.n?'목표 미달':'측정 기록 없음')+
 [7,28].map(n=>{const v=recent(n);return kpi('최근 '+n+'일',duration(v.sum),v.n+'회 측정 · '+v.unknown+'회 미측정')}).join('')+
 kpi('전체 누적',duration(s.sum),s.n+'회 측정 · '+s.unknown+'회 미측정')+'</div><small>완료 '+completed+'회 · 중단 '+rows.filter(r=>r.data.completion==='interrupted').length+'회 · 일시정지와 미확인 시간 제외</small></section>'
}
const stamp=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'미확인';
export function lessonTime(r,esc){
 const d=r.data,m=session(r),why={target_reached:'목표 시간 도달',learner_stop:'학습자 요청',connection_lost:'연결 중단'};
 return '<details><summary>수업 시간 · '+duration(seconds(r))+' / 목표 '+target(r.child)/60+'분</summary><p>시작 '+stamp(d.started_at)+'<br>종료 '+stamp(d.ended_at)+'</p><p>'+(m?'서버 세션 · 정지 '+duration(m.paused)+' · '+why[m.reason]+(m.active==null?' · 시간 신뢰도 확인 불가':''):'서버 확인 전 · '+esc(d.duration_evidence||'시간 근거 없음')+(d.minutes!=null?' · 입력 '+esc(d.minutes)+'분':''))+'</p></details>'+
 (d.corrections.length?'<div class="en-period-note"><b>다시 말해 볼 문장</b>'+d.corrections.slice(0,3).map(c=>'<p>'+esc(c.wrong)+'<br><strong>'+esc(c.correct)+'</strong><br><small>'+esc(c.reason)+'</small></p>').join('')+'</div>':'')
}
export function periodTime(rows,child){
 const s=stats(rows),groups=new Map();
 for(const r of rows){if(!groups.has(r.date))groups.set(r.date,[]);groups.get(r.date).push(r)}
 const days=[...groups].map(([date,a])=>[date,stats(a)]),max=Math.max(target(child),...days.map(([,v])=>v.sum??0));
 return '<section class="card"><h2>기간별 서버 측정 시간 · '+duration(s.sum)+'</h2><p>목표 달성률 '+(s.n?Math.round(100*s.hit/s.n)+'% ('+s.hit+'/'+s.n+'회)':'미측정')+' · 미측정 '+s.unknown+'회</p>'+days.map(([date,v])=>'<div class="row"><small>'+date+'</small>'+(v.sum==null?'':'<progress style="width:40%;accent-color:#207c75" max="'+max+'" value="'+v.sum+'"></progress>')+'<b>'+duration(v.sum)+'</b></div>').join('')+'</section>'
}
