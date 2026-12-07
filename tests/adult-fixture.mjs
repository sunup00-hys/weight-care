import {blank,today,addDays} from '../english-core.mjs';
import {dummyBundle} from '../english-test-core.mjs';
export function adultFixture(run='00000000-0000-0000-0000-000000000000'){
 const b=dummyBundle(run,'youngsun'),prefix='test:'+run+':';
 b.records[0].data.confidence={burden_before:8,burden_after:5,speaking:4,self_reported:true};
 b.records[0].data.sentences[1].expansion_level=7;
 const a=b.records[1].data;a.domain_scores=Object.fromEntries(['business','travel'].map(k=>[k,{rubric_id:'TEST-'+k,difficulty:'TEST',evidence:'TEST ONLY 실전 수행',scores:structuredClone(a.scores)}]));a.cefr={level:'A1',evidence:'TEST ONLY 비공식 더미'};
 for(const kind of ['profile','curriculum','item','item','report','report']){const r=blank(kind,'youngsun');r.is_example=true;r.id=prefix+kind+'-'+b.records.length;const d=r.data;
 if(kind==='profile')d.diagnosis='TEST ONLY 진단';
 if(kind==='curriculum')Object.assign(d,{week:1,topic:'TEST ONLY 업무 소개',goal:'TEST ONLY 독립 기본문장',diagnosis_basis:'TEST ONLY 최초 진단',domain:'business',status:'learned'});
 if(kind==='item'){Object.assign(d,{type:b.records.some(x=>x.kind==='item')?'word':'expression',text:b.records.some(x=>x.kind==='item')?'TEST ONLY equipment':'TEST ONLY We have an issue.',meaning:'테스트',example:'TEST ONLY We have an issue.',grammar:'TEST ONLY 주어 동사',domain:'business',first_date:addDays(today(),-8),status:'mastered',attempts:[-8,-5,0].map((n,i)=>({attempt_id:'test-attempt-'+i,date:addDays(today(),n),correct:true,hint:false,novel:true,repeated:false}))});}
 if(kind==='report'){d.period=b.records.some(x=>x.kind==='report')?'monthly':'weekly';for(const k of ['teacher_opinion','parent_guidance','strategy','observed_attitude','strengths','recurring_errors'])d[k]='TEST ONLY 가상 보고서';}
 b.records.push(r);
 }
 return b;
}
