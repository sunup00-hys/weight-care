export const names={seojun:'서준',chaewon:'채원',youngsun:'영선'};
export const areas={vocabulary:['어휘·표현력',.15],grammar:['문법 활용력',.20],construction:['문장 구성력',.25],listening:['듣기 이해력',.15],fluency:['말하기 유창성',.15],transfer:['응용력',.10]};
export const kinds=['lesson','assessment','curriculum','item','level','report','profile'];
export const types={independent:'도움 없이 스스로 완성',hint:'힌트 후 완성',explanation:'설명 후 완성',repeat:'정답 따라 말함',incomplete:'완성하지 못함'};
export const states={planned:'예정',learning:'학습 중',review:'복습 필요',learned:'학습 완료',mastered:'습득 완료',deferred:'연기'};
export const levels=['단어로 말하기','기본 문장 만들기','일상 영어 대화','자유로운 문장 구성','자신의 생각과 경험 표현','자유 주제 대화','영어 발표 및 토론'];
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
export const addDays=(s,n)=>new Date(Date.parse(s+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const dateOK=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const text=(x,k,required=false)=>assert(typeof x[k]==='string'&&x[k].length<=5000&&(!required||x[k].trim()),k+'는 '+(required?'필수 ':'')+'문자열입니다.');
const num=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;
const list=(x,k)=>{assert(Array.isArray(x[k])&&x[k].length<=300,k+' 배열을 확인하세요.');return x[k];};
export function validateRecord(r){
 assert(object(r),'기록은 객체여야 합니다.');assert(kinds.includes(r.kind),'기록 kind를 확인하세요.');assert(typeof r.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$/.test(r.id),'고유 id는 영문·숫자·_.:- 6~120자로 입력하세요.');assert(Object.hasOwn(names,r.child),'학습자를 확인하세요.');assert(dateOK(r.date),'날짜가 올바르지 않습니다.');assert(object(r.data),'data 객체가 필요합니다.');assert(JSON.stringify(r.data).length<150000,'기록이 너무 큽니다.');assert(r.is_example===undefined||r.is_example===false,'예시 데이터는 운영 DB에 저장할 수 없습니다.');const d=r.data;if(r.child==='youngsun')validateAdult(r);
 if(d.completion!==undefined)assert(['completed','interrupted'].includes(d.completion),'종료 상태를 확인하세요.');
 if(d.achievement_scores!==undefined){assert(object(d.achievement_scores),'일일 평가 영역이 필요합니다.');for(const [k,s] of Object.entries(d.achievement_scores)){assert(Object.hasOwn(dailyAreas,k)&&object(s)&&num(s.score,0,100)&&Number.isInteger(s.questions)&&num(s.questions,1,100)&&typeof s.hint==='boolean','일일 평가 점수·문항·힌트를 확인하세요.');for(const field of ['criterion','difficulty','evidence'])text(s,field,true);}assert(d.achievement==null||d.achievement===dailyScore(d),'일일 성취도는 4개 영역 가중평균과 같아야 합니다.');}
 if(r.expected_version!==undefined)assert(Number.isInteger(r.expected_version)&&r.expected_version>0,'수정 기준 버전을 확인하세요.');
 if(r.kind==='lesson'){
  assert(r.date<=today(),'수업일은 오늘 이후일 수 없습니다.');assert(d.minutes===null||(num(d.minutes,1,240)&&Number.isInteger(d.minutes)),'수업 시간은 확인된 1~240분 또는 null입니다.');for(const k of ['planned_topic','actual_topic','content','grammar','attitude','strengths','needs','parent_guidance','next_topic'])text(d,k,['actual_topic','content'].includes(k));assert(typeof d.topic_changed==='boolean','주제 변경 여부가 필요합니다.');assert(d.achievement===null||num(d.achievement,0,100),'수업 성취도는 null 또는 0~100입니다.');for(const k of ['words','expressions','review'])list(d,k).forEach(v=>assert(typeof v==='string'&&v.length<=1000,k+' 문자열 배열을 확인하세요.'));list(d,'corrections').forEach(c=>{assert(object(c),'교정 객체를 확인하세요.');for(const k of ['wrong','correct','reason'])text(c,k,true);});list(d,'sentences').forEach(s=>{assert(object(s)&&typeof s.eligible==='boolean'&&Object.hasOwn(types,s.outcome),'문장 평가 유형을 확인하세요.');text(s,'text',true);text(s,'reason',!s.eligible);});
 }
 if(r.kind==='assessment'){
  assert(r.date<=today(),'평가일은 오늘 이후일 수 없습니다.');assert(['initial','weekly','monthly'].includes(d.type),'평가 종류를 확인하세요.');for(const k of ['rubric_id','difficulty','evidence'])text(d,k,true);assert(object(d.scores),'영역별 scores가 필요합니다.');assert(Object.keys(d.scores).every(k=>Object.hasOwn(areas,k)),'알 수 없는 평가 영역입니다.');for(const [k,s] of Object.entries(d.scores)){assert(object(s)&&num(s.score,0,100)&&Number.isInteger(s.questions)&&s.questions>=1&&s.questions<=100,k+' 점수·문항 수를 확인하세요.');for(const key of ['criterion','difficulty','evidence'])text(s,key,true);}
 }
 if(r.kind==='curriculum'){assert(Number.isInteger(d.week)&&num(d.week,1,12),'주차는 1~12입니다.');text(d,'topic',true);text(d,'diagnosis_basis',true);assert(Object.hasOwn(states,d.status),'커리큘럼 상태를 확인하세요.');text(d,'goal',true);text(d,'defer_reason');}
 if(r.kind==='item'){
  assert((r.child==='youngsun'?['word','expression','grammar']:['expression','grammar']).includes(d.type),'표현 또는 문법을 선택하세요.');text(d,'text',true);assert(Object.hasOwn(states,d.status),'습득 상태를 확인하세요.');assert(dateOK(d.first_date)&&d.first_date<=today(),'최초 학습일을 확인하세요.');const attempts=list(d,'attempts');for(const a of attempts){assert(object(a)&&dateOK(a.date)&&a.date>=d.first_date&&a.date<=today()&&typeof a.correct==='boolean'&&typeof a.hint==='boolean'&&typeof a.novel==='boolean'&&typeof a.repeated==='boolean','응용 시도 날짜와 정답·힌트·새 상황·따라 말하기 여부를 확인하세요.');}assert(d.status!=='mastered'||masteryDate(d),'3회 독립 활용 성공과 최초 학습 7일 이후 성공 근거가 필요합니다.');
 }
 if(r.kind==='level'){assert(Number.isInteger(d.level)&&num(d.level,1,7),'레벨은 1~7입니다.');text(d,'reason',true);text(d,'assessment_id',true);for(const k of ['construction_evidence','grammar_evidence','conversation_evidence'])text(d,k,true);}
 if(r.kind==='report'){assert(['weekly','monthly'].includes(d.period),'주간·월간을 확인하세요.');assert(dateOK(d.start)&&dateOK(d.end)&&d.start<=d.end,'리포트 기간을 확인하세요.');for(const k of ['teacher_opinion','parent_guidance','strategy','observed_attitude','strengths','recurring_errors'])text(d,k,true);}
 if(r.kind==='profile'){text(d,'display_name',true);text(d,'diagnosis');assert(r.child==='youngsun'?d.grade===null:Number.isInteger(d.grade)&&num(d.grade,1,6),'학년을 확인하세요.');}
 if(['level','item','report'].includes(r.kind))assert(r.date<=today(),'기록 날짜는 오늘 이후일 수 없습니다.');
 return r;
}
export function validateBundle(value){assert(object(value)&&[1,2,3].includes(value.schema_version),'schema_version: 1, 2 또는 3인 객체가 필요합니다.');assert(value.is_example===undefined||value.is_example===false,'예시 데이터는 운영 DB에 저장할 수 없습니다.');assert(Array.isArray(value.records)&&value.records.length>=1&&value.records.length<=100,'records는 1~100개입니다.');assert(new Set(value.records.map(r=>r?.child)).size===1,'한 묶음은 한 학습자만 포함해야 합니다.');const ids=new Set();for(const r of value.records){assert(r.child==='youngsun'?value.schema_version===3:value.schema_version!==3,'성인은 규격 3, 아이들은 기존 규격 1/2를 사용하세요.');validateRecord(r);const key=r.kind+'|'+r.child+'|'+r.id;assert(!ids.has(key),'묶음 내 중복 id: '+r.id);ids.add(key);}if(value.output_contract!==undefined)validateNewOutput(value);return value.records;}
export const totalScore=d=>Object.keys(areas).every(k=>num(d.scores?.[k]?.score,0,100))?Math.round(Object.entries(d.scoring_model==='adult-v1'?adultAreas:areas).reduce((s,[k,a])=>s+d.scores[k].score*a[1],0)*10)/10:null;
export const dailyAreas={understanding:['학습 이해도',.30],independence:['독립 문장 구성',.30],usage:['문법·표현 활용',.25],transfer:['새 상황 응용',.15]};
export const dailyScore=d=>d.achievement_scores?Object.keys(dailyAreas).every(k=>num(d.achievement_scores[k]?.score,0,100))?Math.round(Object.entries(dailyAreas).reduce((s,[k,a])=>s+d.achievement_scores[k].score*a[1],0)*10)/10:null:null;
export function independent(lessons,domain=null){const counts=Object.fromEntries(Object.keys(types).map(k=>[k,0]));for(const r of lessons){const seen=new Set();for(const s of r.data.sentences||[]){const normalized=s.text.trim().toLowerCase().replace(/\s+/g,' '),id=s.sentence_id||normalized;if(seen.has('id:'+id)||seen.has('text:'+normalized))continue;seen.add('id:'+id);seen.add('text:'+normalized);if(s.eligible&&(!domain||s.domain===domain))counts[s.outcome]++;}}const total=Object.values(counts).reduce((a,b)=>a+b,0);return {counts,total,rate:total?Math.round(1000*counts.independent/total)/10:null};}
export function masteryDate(d){const seen=new Set(),success=d.attempts.filter(a=>{const key=a.attempt_id||a.date+'|'+(a.text||'');if(seen.has(key))return false;seen.add(key);return a.correct&&!a.hint&&a.novel&&!a.repeated;}).sort((a,b)=>a.date.localeCompare(b.date));return success.length>=3&&success.some(a=>a.date>=addDays(d.first_date,7))?success.find((a,i)=>i>=2&&success.slice(0,i+1).some(x=>x.date>=addDays(d.first_date,7)))?.date||null:null;}
export const ordered=rows=>[...rows].sort((a,b)=>a.date.localeCompare(b.date)||String(a.created_at||'').localeCompare(String(b.created_at||''))||((a.data?.type==='initial'?-1:0)-(b.data?.type==='initial'?-1:0))||a.id.localeCompare(b.id));
export const comparable=(a,b)=>!!a&&!!b&&a.child===b.child&&a.data.scoring_model===b.data.scoring_model&&a.data.rubric_id===b.data.rubric_id&&a.data.difficulty===b.data.difficulty&&Object.keys(areas).every(k=>{const x=a.data.scores[k],y=b.data.scores[k];return x&&y&&x.criterion===y.criterion&&x.difficulty===y.difficulty&&x.questions===y.questions&&x.hint===y.hint&&x.rubric_version===y.rubric_version;});
export function dueDates(item){const a=[...item.data.attempts].sort((x,y)=>x.date.localeCompare(y.date)),done=new Set();return [1,3,7,14,30].map(n=>{const due=addDays(item.data.first_date,n);const attempt=a.find((v,i)=>!done.has(i)&&v.date>=due);if(attempt)done.add(a.indexOf(attempt));return {date:due,done:!!attempt};});}
export const reviewDue=(item,date=today())=>dueDates(item).some(s=>!s.done&&s.date<=date);
export const acquiredOn=item=>item.data.status==='mastered'?masteryDate(item.data):null;
export function summarize(rows,start='0000-01-01',end=today()){
 const lessons=rows.filter(r=>r.kind==='lesson'&&r.date>=start&&r.date<=end),assessments=ordered(rows.filter(r=>r.kind==='assessment'&&r.date<=end&&totalScore(r.data)!==null)),last=assessments.at(-1),base=assessments[0],previous=assessments.at(-2),items=rows.filter(r=>r.kind==='item'),curr=rows.filter(r=>r.kind==='curriculum'),lv=ordered(rows.filter(r=>r.kind==='level'&&r.date<=end)).at(-1),complete=curr.filter(r=>r.data.status==='mastered').length;
 const expressionKey=s=>s.trim().toLowerCase().replace(/\s+/g,' '),expressionItems=items.filter(r=>r.data.type==='expression'&&r.date<=end),allExpressions=new Set([...expressionItems.map(r=>expressionKey(r.data.text)),...rows.filter(r=>r.kind==='lesson'&&r.date<=end).flatMap(r=>r.data.expressions.map(expressionKey))].filter(Boolean));
 return {lessons,assessments,last,base,previous,minutes:lessons.reduce((s,r)=>s+(r.data.minutes||0),0),sessions:lessons.length,independent:independent(lessons),score:last?totalScore(last.data):null,growth:comparable(base,last)?Math.round((totalScore(last.data)-totalScore(base.data))*10)/10:null,recentGrowth:comparable(previous,last)?Math.round((totalScore(last.data)-totalScore(previous.data))*10)/10:null,expressions:allExpressions.size,mastered:new Set(expressionItems.filter(r=>acquiredOn(r)&&acquiredOn(r)<=end).map(r=>expressionKey(r.data.text))).size,newlyMastered:new Set(expressionItems.filter(r=>acquiredOn(r)>=start&&acquiredOn(r)<=end).map(r=>expressionKey(r.data.text))).size,level:lv?.data.level??null,learningProgress:curr.length?Math.round(100*curr.filter(r=>['learned','mastered'].includes(r.data.status)).length/curr.length):null,progress:curr.length?Math.round(100*complete/curr.length):null};
}
export function blank(kind,child,date=today()){
 const data={lesson:{minutes:null,completion:'completed',started_at:null,ended_at:null,duration_evidence:'',achievement_rubric:'daily-v2',achievement_scores:{},planned_topic:'',actual_topic:'',topic_changed:false,content:'',words:[],expressions:[],grammar:'',corrections:[],sentences:[],achievement:null,attitude:'',strengths:'',needs:'',parent_guidance:'',next_topic:'',review:[]},assessment:{type:'initial',rubric_id:'family-english-v1',difficulty:'',evidence:'',scores:{}},curriculum:{week:1,topic:'',goal:'',diagnosis_basis:'',status:'planned',defer_reason:''},item:{type:'expression',text:'',first_date:date,status:'learning',attempts:[]},level:{level:1,reason:'',assessment_id:'',construction_evidence:'',grammar_evidence:'',conversation_evidence:''},report:{period:'weekly',start:date,end:date,teacher_opinion:'',parent_guidance:'',strategy:'',observed_attitude:'',strengths:'',recurring_errors:''},profile:{display_name:names[child],grade:child==='youngsun'?null:child==='seojun'?4:1,diagnosis:''}}[kind];if(child==='youngsun'){if(kind==='assessment')Object.assign(data,{scoring_model:'adult-v1',rubric_id:'adult-english-v1',domain_scores:{},cefr:null});if(kind==='lesson')Object.assign(data,{business_content:'',travel_content:'',confidence:{burden_before:null,burden_after:null,speaking:null,self_reported:false}});if(['item','curriculum'].includes(kind))Object.assign(data,{domain:'common'});if(kind==='item')Object.assign(data,{meaning:'',example:'',grammar:''});}return {kind,id:crypto.randomUUID(),child,date,data};
}

// Adult rubric is explicit; children retain the original weights.
export const adultAreas={vocabulary:['어휘·실무 표현',.15],grammar:['문법·시제',.15],construction:['독립 문장 구성',.25],listening:['듣기 이해력',.15],fluency:['말하기 유창성',.20],transfer:['새 상황 응용',.10]};
export const domains={business:'반도체 비즈니스',travel:'여행',common:'공통'};
export const expansionLevels=['기본 문장','대상·목적어 추가','시간·장소·상태 추가','이유·목적·조건 추가','결과·향후 계획 추가','여러 문장으로 상황 설명','의견 전달 및 자유 질의응답'];
export function validateAdult(r){const d=r.data;
 if(r.kind==='assessment'){
  assert(d.scoring_model==='adult-v1','성인 평가 모델은 adult-v1입니다.');
  for(const [domain,x] of Object.entries(d.domain_scores||{})){assert(['business','travel'].includes(domain),'실전 평가 영역 오류');validateRecord({kind:'assessment',id:'domain-evaluation',child:'seojun',date:r.date,data:{type:d.type,rubric_id:x.rubric_id,difficulty:x.difficulty,evidence:x.evidence,scores:x.scores}});}
  if(d.cefr!=null)assert(object(d.cefr)&&['A1','A2','B1','B2','C1','C2'].includes(d.cefr.level)&&typeof d.cefr.evidence==='string'&&d.cefr.evidence.trim(),'CEFR 참고 근거가 필요합니다.');
 }
 if(r.kind==='lesson'){
  for(const k of ['business_content','travel_content'])text(d,k);
  for(const s of d.sentences||[]){assert(['business','travel','common'].includes(s.domain),'성인 평가 문장 영역이 필요합니다.');if(s.expansion_level!=null)assert(Number.isInteger(s.expansion_level)&&num(s.expansion_level,1,7),'문장 확장 단계 오류');}
  const c=d.confidence;assert(object(c)&&typeof c.self_reported==='boolean','자신감 자기평가 여부가 필요합니다.');assert(c.self_reported===['burden_before','burden_after','speaking'].some(k=>c[k]!=null),'자기평가 수치가 없으면 self_reported=false여야 합니다.');for(const k of ['burden_before','burden_after','speaking'])assert(c[k]===null||num(c[k],0,10)&&c.self_reported,'0~10 본인 자기평가 또는 null만 허용합니다.');
 }
 if(['item','curriculum'].includes(r.kind))assert(Object.hasOwn(domains,d.domain),'학습 영역을 확인하세요.');
}
export function adultSummary(rows,end=today()){
 const a=rows.filter(r=>r.child==='youngsun'&&r.date<=end),s=summarize(a,'0000-01-01',end),lessons=ordered(s.lessons),dates=[...new Set(lessons.map(r=>r.date))].sort();
 let streak=0,day=dates.includes(end)?end:addDays(end,-1);while(dates.includes(day)){streak++;day=addDays(day,-1);}
 const stages={business:null,travel:null},performances={},confidence=ordered(lessons.filter(r=>r.data.confidence?.self_reported));
 for(const r of lessons){const seen=new Set();for(const x of r.data.sentences||[]){const key=x.text.trim().toLowerCase().replace(/\s+/g,' '),id=x.sentence_id||key;if(seen.has('id:'+id)||seen.has('text:'+key))continue;seen.add('id:'+id);seen.add('text:'+key);if(x.eligible&&x.outcome==='independent'&&x.expansion_level&&['business','travel'].includes(x.domain)&&(!stages[x.domain]||x.expansion_level>stages[x.domain].level))stages[x.domain]={level:x.expansion_level,date:r.date,text:x.text};}}
 for(const domain of ['business','travel']){const evals=ordered(a.filter(r=>r.kind==='assessment'&&r.data.domain_scores?.[domain]&&totalScore({...r.data.domain_scores[domain],scoring_model:'adult-v1'})!==null));const first=evals[0],last=evals.at(-1),x=last?.data.domain_scores[domain],b=first?.data.domain_scores[domain];const same=first&&last&&comparable({...first,data:{...b,scoring_model:'adult-v1'}},{...last,data:{...x,scoring_model:'adult-v1'}});performances[domain]={score:x?totalScore({...x,scoring_model:'adult-v1'}):null,growth:same?Math.round((totalScore({...x,scoring_model:'adult-v1'})-totalScore({...b,scoring_model:'adult-v1'}))*10)/10:null,date:last?.date??null,independent:independent(lessons,domain)};}
 const latest=a.filter(r=>r.kind==='assessment'&&r.data.cefr).sort((x,y)=>y.date.localeCompare(x.date))[0];
 const latestConfidence=k=>confidence.filter(r=>r.data.confidence[k]!=null).at(-1)?.data.confidence[k]??null;
 const wordKeys=new Set([...a.filter(r=>r.kind==='item'&&r.data.type==='word').map(r=>r.data.text),...lessons.flatMap(r=>r.data.words)].map(x=>x.trim().toLowerCase()).filter(Boolean));const masteredWords=a.filter(r=>r.kind==='item'&&r.data.type==='word'&&acquiredOn(r)&&acquiredOn(r)<=end).length;return {...s,words:wordKeys.size,masteredWords,days:dates.length,streak,stages,performances,cefr:latest?.data.cefr??null,confidence:Object.fromEntries(['burden_before','burden_after','speaking'].map(k=>[k,latestConfidence(k)])),review:a.filter(r=>r.kind==='item'&&reviewDue(r,end)).length};
}

export const outputContract='family-gpt-v1';
export function validateTransportBundle(value){
 assert(object(value)&&[1,2,3].includes(value.schema_version),'지원되는 schema_version이 필요합니다.');
 assert(value.is_example===undefined||value.is_example===false,'예시 데이터는 운영에 전송하지 않습니다.');
 assert(Array.isArray(value.records)&&value.records.length>=1&&value.records.length<=100,'records는 1~100개입니다.');
 const learner=value.records[0]?.child;assert(Object.hasOwn(names,learner),'학습자를 확인하세요.');
 assert(value.records.every(r=>object(r)&&r.child===learner),'한 묶음은 한 학습자만 포함해야 합니다.');
 assert(value.records.filter(r=>r.kind==='lesson').length===1,'전송 묶음에는 lesson이 정확히 1개 필요합니다.');
 assert(learner==='youngsun'?value.schema_version===3:value.schema_version!==3,'성인 v3 / 아이들 v1·v2 규격을 확인하세요.');
 assert(value.records.every(r=>r.is_example===undefined||r.is_example===false),'예시 데이터는 운영에 전송하지 않습니다.');
 if(value.output_contract!==undefined)validateBundle(value);
 return value;
}
export function validateNewOutput(value){
 assert(value.output_contract===outputContract,'알 수 없는 신규 출력 계약입니다.');
 const records=value.records;assert(records.filter(r=>r.kind==='lesson').length===1,'신규 출력에는 lesson이 정확히 1개 필요합니다.');
 assert(value.schema_version===(records[0].child==='youngsun'?3:2),'신규 출력은 아이들 v2 / 성인 v3입니다.');
 const required=(x,keys)=>{for(const k of keys)assert(Object.hasOwn(x,k),'신규 출력 필수 항목 누락: '+k);};
 const stable=x=>assert(typeof x==='string'&&x.trim()&&x.length<=120,'고유 문장/시도 ID가 필요합니다.');
 const score=s=>{required(s,['hint','rubric_version']);assert(typeof s.hint==='boolean','hint는 실제 도움 여부입니다.');text(s,'rubric_version',true);};
 for(const r of records){const d=r.data;
  if(r.kind==='lesson'){
   required(d,['completion','started_at','ended_at','duration_evidence','achievement_rubric','achievement_scores']);assert(d.achievement_rubric==='daily-v2','일일 기준은 daily-v2입니다.');
   for(const k of ['started_at','ended_at'])assert(d[k]===null||typeof d[k]==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(d[k])&&Number.isFinite(Date.parse(d[k])),'확인된 시각 또는 null이 필요합니다.');text(d,'duration_evidence');
   for(const sentence of d.sentences){required(sentence,['sentence_id']);stable(sentence.sentence_id);if(r.child==='youngsun')required(sentence,['expansion_level']);}
  }
  if(r.kind==='item')for(const a of d.attempts){required(a,['attempt_id']);stable(a.attempt_id);}
  if(r.kind==='assessment'){for(const s of Object.values(d.scores))score(s);for(const domain of Object.values(d.domain_scores||{}))for(const s of Object.values(domain.scores))score(s);}
  if(r.kind==='level'){required(d,['next_goal']);text(d,'next_goal');}
 }
 return records;
}
