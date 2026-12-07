import assert from 'node:assert/strict';
import {blank,today,addDays} from '../english-core.mjs';
import {reportingData,timeLabel,lessonInsights,lessonVocabulary,periodFeedback} from '../english-report.mjs';
const date=addDays(today(),-1),records=['seojun','chaewon','youngsun'].map(child=>{
 const r=blank('lesson',child,date);r.id='local-report-'+child;
 Object.assign(r.data,{actual_topic:child+' topic',content:'Local test only',strengths:'Observed strength',needs:'Practice objects',next_topic:'Add time and place',words:['test','TEST'],expressions:['I read.'],review:['Review I read.'],corrections:[{wrong:'I reads',correct:'I read.',reason:'Verb agreement'}],sentences:[{sentence_id:'s1',text:'I read.',eligible:true,outcome:'independent',reason:'Own response',domain:'travel',expansion_level:1},{sentence_id:'s1',text:'I read.',eligible:true,outcome:'repeat',reason:'Retry',domain:'travel',expansion_level:null},{sentence_id:'s2',text:'I swim.',eligible:true,outcome:'hint',reason:'Hint',domain:'travel',expansion_level:null}]});return r;
});
const original=JSON.stringify(records),m=reportingData(records,'seojun');
assert.equal(m.lessons.length,1);assert.equal(m.summary.score,null);assert.equal(m.independent.rate,50);assert.equal(m.independent.total,2);
assert.equal(timeLabel(m),'시간 미확인');assert.equal(m.unknownTime,1);assert.deepEqual(m.words,['test']);assert.equal(m.hasItems,false);assert.equal(m.hasAssessment,false);
assert(lessonInsights(m).includes('Add time and place'));assert(lessonVocabulary(m).includes('I read.'));assert(periodFeedback(m).includes('Observed strength'));
assert.equal(reportingData(records,'seojun',{start:today()}).lessons.length,0);
assert.equal(timeLabel(reportingData([],'seojun')),'기록 없음');
const timed=structuredClone(records[0]);timed.id='timed';timed.data.minutes=8;
assert.equal(timeLabel(reportingData([...records,timed],'seojun')),'8분 + 미확인');
const escaped=structuredClone(records[0]);escaped.data.strengths='<img src=x onerror=alert(1)>';assert(!lessonInsights(reportingData([escaped],'seojun')).includes('<img'));
assert.equal(JSON.stringify(records),original);

// Exercise the actual mount/render handlers with a minimal DOM and read-only DB.
const elements=[];class Element{constructor(){this.innerHTML='';this.events={};this.classList={toggle(){}};this.open=false;}append(x){elements.push(x);}insertAdjacentHTML(){}setAttribute(){}addEventListener(k,f){this.events[k]=f;}querySelector(){return {textContent:'',classList:{toggle(){}}};}}
const app=new Element(),nav=new Element();globalThis.document={querySelector:()=>nav,createElement:()=>new Element(),getElementById:()=>app,body:new Element()};
const context=()=>({uid:'local-test',preview:false,db:{from:table=>{const q={select:()=>q,eq:()=>q,order:()=>q,range:async()=>({data:table==='child_english_records'?records:[]}),limit:async()=>({data:[]})};return q;},rpc:async()=>({data:{checked:0,saved:0,duplicates:0,failed:0}})}});
const {mountEnglish}=await import('../english-app.mjs');
for(const adult of [false,true]){
 const api=mountEnglish({context,adult}),root=elements.at(-2);await api.refresh();
 assert(root.innerHTML.includes('최근 수업'));assert(root.innerHTML.includes('시간 미확인'));assert(root.innerHTML.includes('Observed strength'));
 const click=dataset=>root.events.click({target:{closest:()=>({dataset})}});
 for(const page of ['daily','curriculum','items','assessment','reports','overview']){click({page});assert(root.innerHTML.includes('en-body'));}
 click({page:'daily'});assert(root.innerHTML.includes(date+' · 1회 수업'));
 click({page:'items'});assert(root.innerHTML.includes('I read.'));assert(root.innerHTML.includes('수업에서 남긴 복습 과제'));
 if(!adult){click({enChild:'chaewon'});click({page:'overview'});assert(root.innerHTML.includes('chaewon topic'));assert(!root.innerHTML.includes('seojun topic'));}
}
console.log('PASS family reports: lesson-only visibility, unknown time, no fabricated assessment/mastery, learner/period isolation, escaping, all six menus and latest-date selection.');
