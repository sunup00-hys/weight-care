import assert from 'node:assert/strict';
import {blank} from '../english-core.mjs';
import {splitLessons,createEnglishSync,syncColor} from '../english-sync.mjs';
const a=blank('lesson','seojun');a.data.actual_topic='QA';a.data.content='QA';const b=structuredClone(a);b.id='second-fixture';const item=blank('item','seojun');item.data.text='QA';
const bundles=splitLessons([a,item,b]);assert.equal(bundles.length,2);assert.equal(bundles[0].records.length,2);assert.equal(bundles[1].records.length,1);assert.equal(bundles[1].records[0].id,b.id);
let calls=0,refreshes=0;const response={data:{checked:0,saved:0,duplicates:0,failed:0,remaining:0,errors:[],synced_at:new Date().toISOString()},error:null};
function query(){const q={select:()=>q,eq:()=>q,order:()=>q,range:async()=>({data:[],error:null}),limit:async()=>({data:[],error:null})};return q;}
const db={rpc:async()=>{calls++;return response;},from:query};
const sync=createEnglishSync({context:()=>({db,uid:'owner-fixture',preview:false}),refresh:async()=>refreshes++,onChange:()=>{}});
await sync.sync();await sync.sync();assert.equal(calls,1);assert.equal(refreshes,1);await sync.sync({force:true});assert.equal(calls,2);assert.equal(syncColor('applied'),'done');assert.equal(syncColor('received'),'pending');assert.equal(syncColor('conflict'),'error');
console.log('PASS sync controller: per-lesson bundles, associated records, throttle, explicit retry and server status colors.');
