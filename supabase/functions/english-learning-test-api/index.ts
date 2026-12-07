// Isolated test endpoint. No production table/RPC names and no service-role key.
import {adultSummary,summarize} from './english-core.mjs';
const headers={'Access-Control-Allow-Origin':'https://sunup00-hys.github.io','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({ok:false,test_only:true,error:'POST required'},405);
 const authorization=req.headers.get('Authorization');if(!authorization?.startsWith('Bearer '))return reply({ok:false,test_only:true,error:'Login required'},401);
 const base=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_ANON_KEY')!;
 const authHeaders={Authorization:authorization,apikey:key,'Content-Type':'application/json'};
 const check=await fetch(base+'/auth/v1/user',{headers:authHeaders});if(!check.ok)return reply({ok:false,test_only:true,error:'Invalid user session'},401);
 async function rpc(name:string,args:unknown){if(!name.startsWith('english_test_'))throw Error('Test RPC only');const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:authHeaders,body:JSON.stringify(args)});const data=await r.json();if(!r.ok)throw Error(data.message||'Test API error');return data;}
 try{
  const raw=await req.text();if(raw.length>1000000)return reply({ok:false,test_only:true,error:'1MB limit'},413);
  const body=JSON.parse(raw);if(body.test_only!==true)throw Error('Explicit test_only=true required');
  const allowed=['start','context','receive','status','sync','edit','delete'];if(!allowed.includes(body.action))throw Error('Unknown test action');
  if(body.child!==undefined&&!['seojun','chaewon','youngsun'].includes(body.child))throw Error('Invalid test child');
  if(body.action==='start')return reply({ok:true,...await rpc('english_test_start',{})});
  if(typeof body.run_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.run_id))throw Error('Valid test run required');
  const p_run=body.run_id;
  if(body.action==='context'||body.action==='status'){
   if(body.action==='context'&&!body.child)throw Error('One child required for context');
   const result=await rpc('english_test_read',{p_run,p_child:body.child||null});const summary=summarize(result.records);
   return reply({ok:true,...result,adult_summary:body.child==='youngsun'?adultSummary(result.records):undefined,summary:{sessions:summary.sessions,minutes:summary.minutes,score:summary.score,independent:summary.independent},final_lessons:result.records.filter(r=>r.kind==='lesson')});
  }
  if(body.action==='receive'){
   const receipt=await rpc('english_test_receive',{p_run,p_bundle:body.bundle});
   if(body.defer_processing===true)return reply({ok:true,test_only:true,received:true,applied:false,receipt});
   const result=await rpc('english_test_process',{p_run,p_receipt:receipt.receipt_id,p_retry:false});
   const applied=result.status==='applied';return reply({ok:applied,test_only:true,received:true,applied,receipt,result},applied?200:202);
  }
  if(body.action==='sync')return reply({ok:true,...await rpc('english_test_sync',{p_run,p_child:body.child||null,p_retry:body.retry===true})});
  if(body.action==='edit')return reply({ok:true,...await rpc('english_test_edit',{p_run,p_record:body.record})});
  if(body.action==='delete')return reply({ok:true,...await rpc('english_test_delete',{p_run,p_id:body.id,p_child:body.child,p_version:body.version})});
 }catch(e){return reply({ok:false,test_only:true,error:e.message||'Test request failed'},400);}
});
