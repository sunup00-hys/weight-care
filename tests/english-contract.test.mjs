import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {validateBundle,validateTransportBundle,dailyScore,blank,outputContract} from '../english-core.mjs';
import {contractFixture,validatorCopy} from './english-contract-fixture.mjs';
import {splitLessons} from '../english-sync.mjs';
const fixtures=['seojun','chaewon','youngsun'].map(x=>validatorCopy(contractFixture(x)));
for(const b of fixtures){validateBundle(b);validateTransportBundle(b);assert.equal(splitLessons(b.records,{outputContract})[0].output_contract,outputContract);}
const child=fixtures[0],adult=fixtures[2];
for(const field of ['completion','started_at','ended_at','duration_evidence','achievement_rubric','achievement_scores']){const x=structuredClone(child);delete x.records[0].data[field];assert.throws(()=>validateBundle(x),field);}
for(const [fixture,kind,path] of [[child,'lesson',['sentences',0,'sentence_id']],[adult,'lesson',['sentences',0,'expansion_level']],[adult,'item',['attempts',0,'attempt_id']],[child,'assessment',['scores','grammar','hint']],[child,'assessment',['scores','grammar','rubric_version']],[adult,'assessment',['domain_scores','business','scores','grammar','hint']]]){
 const x=structuredClone(fixture),r=x.records.find(r=>r.kind===kind);let o=r.data;for(const k of path.slice(0,-1))o=o[k];delete o[path.at(-1)];assert.throws(()=>validateBundle(x),path.join('.'));
}
const lv=blank('level','seojun');Object.assign(lv.data,{reason:'observed',assessment_id:child.records[1].id,construction_evidence:'observed',grammar_evidence:'observed',conversation_evidence:'observed'});assert.throws(()=>validateBundle({...child,records:[...child.records,lv]}),/next_goal/);lv.data.next_goal='';validateBundle({...child,records:[...child.records,lv]});
const trueWithoutValues=structuredClone(adult);trueWithoutValues.records[0].data.confidence={burden_before:null,burden_after:null,speaking:null,self_reported:true};assert.throws(()=>validateBundle(trueWithoutValues));
const falseWithValue=structuredClone(adult);falseWithValue.records[0].data.confidence.self_reported=false;assert.throws(()=>validateBundle(falseWithValue));
const emptyScores=structuredClone(child);emptyScores.records[0].data.achievement_scores={};emptyScores.records[0].data.achievement=null;emptyScores.records[1].data.scores={};validateBundle(emptyScores);assert.equal(dailyScore(emptyScores.records[0].data),null);assert.equal(dailyScore({achievement:95}),null);
assert.throws(()=>validateBundle({...child,schema_version:1}));assert.throws(()=>validateBundle({...adult,schema_version:2}));assert.throws(()=>validateBundle({...child,output_contract:'unknown'}));
const mixed={schema_version:2,records:[...child.records,...fixtures[1].records]};assert.throws(()=>validateBundle(mixed),/학습자/);assert.throws(()=>validateTransportBundle(mixed));
const extraLesson=structuredClone(child.records[0]);extraLesson.id='second-real-id';assert.throws(()=>validateTransportBundle({...child,records:[...child.records,extraLesson]}));assert.throws(()=>validateTransportBundle({...child,records:[child.records[1]]}));assert.throws(()=>validateTransportBundle({...child,records:Array(101).fill(child.records[0])}));assert.throws(()=>validateBundle(contractFixture()),/예시/);
const legacy=structuredClone(child);delete legacy.output_contract;legacy.schema_version=1;for(const k of ['completion','started_at','ended_at','duration_evidence','achievement_rubric','achievement_scores'])delete legacy.records[0].data[k];legacy.records[0].data.achievement=75;delete legacy.records[0].data.sentences[0].sentence_id;delete legacy.records[1].data.scores.grammar.hint;delete legacy.records[1].data.scores.grammar.rubric_version;validateBundle(legacy);validateTransportBundle(legacy);
writeFileSync('/tmp/english-contract-validation-fixtures.json',JSON.stringify({fixtures,legacy,trueWithoutValues,falseWithValue,levelRecord:lv}));
execFileSync('python',['tests/english-contract-schema.test.py'],{stdio:'inherit'});
console.log('PASS strict output required fields, no fabricated score, confidence consistency, envelopes and legacy compatibility.');
