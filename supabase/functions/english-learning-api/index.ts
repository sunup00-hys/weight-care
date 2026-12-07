// User JWT is verified by the gateway AND Auth. Never use a Service Role key.
import {validateTransportBundle,adultSummary,summarize,reviewDue,today,ordered} from './english-core.mjs';
const cors={'Access-Control-Allow-Origin':'https://sunup00-hys.github.io','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({ok:false,error:'POST required'},405);
 const authorization=req.headers.get('Authorization');if(!authorization?.startsWith('Bearer '))return json({ok:false,error:'Authentication required'},401);
 const base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_ANON_KEY')!,headers={Authorization:authorization,apikey:key,'Content-Type':'application/json'};
 const userResponse=await fetch(base+'/auth/v1/user',{headers});if(!userResponse.ok)return json({ok:false,error:'Invalid or expired user session'},401);
 const user=await userResponse.json();
 async function call(name:string,args:unknown){const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(args)});const data=await r.json();if(!r.ok)throw Error(data.message||'Database request failed');return data;}
 try{
  const raw=await req.text();if(raw.length>1000000)return json({ok:false,error:'Request exceeds 1MB'},413);
  const body=JSON.parse(raw);if(!['receive','sync','context','status'].includes(body.action))return json({ok:false,error:'Unknown action'},400);
  if(body.child!==undefined&&!['seojun','chaewon','youngsun'].includes(body.child))return json({ok:false,error:'Invalid child'},400);
  if(body.date!==undefined&&!/^\d{4}-\d{2}-\d{2}$/.test(body.date))return json({ok:false,error:'Invalid date'},400);
  if(body.action==='receive'){
   validateTransportBundle(body.bundle);if(body.child&&body.child!==body.bundle.records[0].child)return json({ok:false,error:'Learner mismatch'},400);
   const receipt=await call('receive_child_english',{p_bundle:body.bundle});
   if(body.defer_processing===true)return json({ok:true,received:true,receipt,applied:false});
   try{const result=await call('process_child_english',{p_receipt:receipt.receipt_id,p_retry:false});const applied=result.status==='applied';return json({ok:applied,received:true,receipt,result,applied},applied?200:202);}
   catch(e){return json({ok:false,received:true,receipt,error:e.message,retryable:true},202);}
  }
  if(body.action==='sync')return json({ok:true,result:await call('sync_child_english',{p_child:body.child||null,p_date:body.date||null,p_retry:body.retry===true})});
  const params=new URLSearchParams({user_id:'eq.'+user.id,select:'*',order:'date.asc,id.asc,kind.asc,child.asc'});if(body.child)params.set('child','eq.'+body.child);
  if(body.action==='context'&&!body.child)return json({ok:false,error:'A single child is required'},400);
  const rows=[];for(let offset=0;;offset+=1000){const r=await fetch(base+'/rest/v1/child_english_records?'+params,{headers:{...headers,Range:`${offset}-${offset+999}`}});if(!r.ok)throw Error('Record lookup failed');const page=await r.json();rows.push(...page);if(page.length<1000)break;}
  const ip=new URLSearchParams({user_id:'eq.'+user.id,select:'id,child,lesson_id,lesson_date,status,received_at,processed_at,error,attempts',order:'received_at.desc,id.asc'});if(body.child)ip.set('child','eq.'+body.child);if(body.date)ip.set('lesson_date','eq.'+body.date);
  const inbox=[];for(let offset=0;;offset+=1000){const r=await fetch(base+'/rest/v1/child_english_inbox?'+ip,{headers:{...headers,Range:`${offset}-${offset+999}`}});if(!r.ok)throw Error('Inbox lookup failed');const page=await r.json();inbox.push(...page);if(page.length<1000)break;}
  if(body.action==='status')return json({ok:true,child:body.child||null,date:body.date||null,final_lessons:rows.filter(r=>r.kind==='lesson'&&(!body.date||r.date===body.date)),inbox,project_history_access:false});
  const summary=summarize(rows);return json({ok:true,schema_version:body.child==='youngsun'?3:2,adult_summary:body.child==='youngsun'?adultSummary(rows):undefined,child:body.child,as_of:today(),records:ordered(rows).map(r=>({kind:r.kind,id:r.id,child:r.child,date:r.date,data:r.data,expected_version:r.version})),current_level:summary.level,latest_assessment:summary.last||null,initial_assessment:summary.base||null,curriculum:rows.filter(r=>r.kind==='curriculum'),review_today:rows.filter(r=>r.kind==='item'&&reviewDue(r)),recurring_errors:rows.filter(r=>r.kind==='item'&&r.data.attempts.filter(a=>!a.correct).length>=2),storage_state:inbox,project_history_access:false});
 }catch(e){return json({ok:false,error:e.message||'Request failed',applied:false},400);}
});
