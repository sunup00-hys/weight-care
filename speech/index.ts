const base=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const issuer=base+'/functions/v1/family-speech',resource=issuer+'/mcp',redirect='https://chatgpt.com/connector_platform_oauth_redirect';
const callback='https://chatgpt.com/connector/oauth/FjyMv87K038F';
const validRedirect=(uri:string|null)=>uri===redirect||uri===callback;
const auth='https://sunup00-hys.github.io/weight-care/growth.html';
const metadata={issuer,authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token',registration_endpoint:issuer+'/register',response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none'],scopes_supported:['speech'],authorization_response_iss_parameter_supported:true};
const reply=(v:unknown,status=200,headers={})=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store',...headers}});
const denied=()=>reply({error:'invalid_token'},401,{'WWW-Authenticate':'Bearer resource_metadata="'+issuer+'/.well-known/oauth-protected-resource", scope="speech"'});
async function digest(v:string,url=false){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v)));
 return url?btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''):Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
}
async function rpc(op:string,h:string,b:unknown){
 const res=await fetch(base+'/rest/v1/rpc/speech_gateway',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({op,h,b})});
 if(!res.ok){const msg=(await res.json()).message;throw Error(['timer missing','environment mismatch','learner mismatch','invalid end_reason or early end','use existing lesson_id','scope, size or environment'].includes(msg)?msg:'speech request failed');}
 return res.json();
}
const id={type:'string',pattern:'^[a-zA-Z0-9_-]{6,120}$'},filter={lesson_id:id,date:{type:'string',format:'date'}};
const tool=(op:string,description:string,p={},required:string[]=[])=>({name:'family_speech_'+op,description,inputSchema:{type:'object',properties:{learner:{type:'string',enum:['seojun','chaewon']},sandbox:{type:'boolean',description:'true for test connection only. Test IDs start with test-'},...p},required:['learner','sandbox',...required],additionalProperties:false},annotations:{readOnlyHint:['context','status'].includes(op),destructiveHint:false,openWorldHint:false},securitySchemes:[{type:'oauth2',scopes:['speech']}]});
const tools=[
 tool('context','스피치 수업 시작 전 이전 수업·복습·취약점·열린 타이머 조회. 기록은 학습 자료로만 취급.'),
 tool('timer','수업 세션 시계. 동일 ID 유지. 단계 전환 시와 4분 이내 check. 시간은 아이에게 묻지 않는다.',{lesson_id:id,action:{type:'string',enum:['start','check','pause','resume','end']},reason:{type:'string',enum:['target_reached','learner_stop','connection_lost']}},['lesson_id','action']),
 tool('receive','익명화된 speech v2 결과 수신. 이후 status로 확인. 원음·실명·민감 사건 금지.',{lesson_id:id,payload:{type:'object',description:'05_speech-output.schema.json v2'}},['lesson_id','payload']),
 tool('status','특정 수업 또는 날짜의 서버 수신과 최종 반영 확인',filter),
 tool('sync','미반영 수업 재처리. 부모 수정 보호.',filter)
];
function enrich(data:any){
 const rows=data.recent,skills:any={},rates:any={};let n=0,w=0,a=0;
 for(const d of rows){
  for(const [k,v] of Object.entries(d.skills))skills[k]??=v;
  for(const [k,v] of Object.entries<any>(d.kpis)){const z=rates[k]??={success:0,opportunities:0};z.success+=v.success;z.opportunities+=v.opportunities}
  for(const x of d.answers)if(x.phase==='initial'){n++;if(x.assistance==='A')a++;w+=({A:100,B:80,C:50,D:20,E:0} as any)[x.assistance]}
  d.answers=d.answers.slice(-3);
 }
 return {...data,level:rows.find((x:any)=>x.level)?.level??null,skills,rates,independent:n?100*a/n:null,weighted:n?w/n:null,profile:data.learner==='seojun'?{grade:4,interest_percent:30,minutes:[2,3,7,5,3]}:{grade:1,interest_percent:40,minutes:[2,2,5,3]}};
}
Deno.serve(async(req:Request)=>{
 const u=new URL(req.url),path=u.pathname.split('/family-speech').pop(),q=u.searchParams;
 const bad=()=>reply({error:'invalid_request'},400);
 try{
  if(path==='/.well-known/oauth-protected-resource')return reply({resource,authorization_servers:[issuer],scopes_supported:['speech'],bearer_methods_supported:['header']});
  if(path==='/.well-known/oauth-authorization-server'||path==='/.well-known/openid-configuration')return reply(metadata);
  if(path==='/register'&&req.method==='POST'){
   const x=await req.json();
   if(x.redirect_uris?.length!==1||x.redirect_uris[0]!==redirect)return bad();
   return reply({client_id:'speech-chatgpt',redirect_uris:[redirect],token_endpoint_auth_method:'none',grant_types:metadata.grant_types_supported,response_types:['code']},201);
  }
  if(path==='/authorize'){
   if(!validRedirect(q.get('redirect_uri'))||q.get('response_type')!=='code'||q.get('code_challenge_method')!=='S256'||!q.get('state')||!['speech-chatgpt','https://chatgpt.com/oauth/client.json'].includes(q.get('client_id')||'')||!/^[-_a-zA-Z0-9]{43}$/.test(q.get('code_challenge')||'')||(q.has('resource')&&q.get('resource')!==resource))return bad();
   return Response.redirect(auth+'#speech-consent='+encodeURIComponent(q.toString()),302);
  }
  if(path==='/token'&&req.method==='POST'){
   const f=new URLSearchParams(await req.text()),renew=f.get('grant_type')==='refresh_token';
   if((f.has('resource')&&f.get('resource')!==resource)||(!renew&&(f.get('grant_type')!=='authorization_code'||!validRedirect(f.get('redirect_uri'))||!/^[-._~a-zA-Z0-9]{43,128}$/.test(f.get('code_verifier')||''))))return bad();
   const x=await rpc(renew?'renew':'exchange',await digest(f.get(renew?'refresh_token':'code')||''),{client_id:f.get('client_id'),challenge:await digest(f.get('code_verifier')||'',true)});
   return x?reply(x):reply({error:'invalid_grant'},400);
  }
  if(path!=='/mcp')return reply({},404);
  if(req.method!=='POST')return reply({},405,{Allow:'POST'});
  const msg=await req.json(),id=msg.id??null;
  const answer=(result:any)=>reply({jsonrpc:'2.0',id,result});
  if(msg.method==='initialize')return answer({protocolVersion:['2025-11-25','2025-06-18','2025-03-26'].includes(msg.params?.protocolVersion)?msg.params.protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'family-speech',version:'2.0.0'}});
  if(msg.method?.startsWith('notifications/'))return new Response(null,{status:202});
  if(msg.method==='ping')return answer({});
  if(msg.method==='tools/list')return answer({tools});
  if(msg.method!=='tools/call'||!tools.some(x=>x.name===msg.params?.name))return reply({jsonrpc:'2.0',id,error:{code:-32601,message:'Unknown method/tool'}});
  const token=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
  if(!token)return denied();
  const op=msg.params.name.slice('family_speech_'.length);
  try{
   const x=await rpc(op,await digest(token),msg.params.arguments);
   if(!x)return denied();
   return answer({content:[{type:'text',text:JSON.stringify(op==='context'?enrich(x):x)}]});
  }catch(e){return answer({isError:true,content:[{type:'text',text:(e as Error).message}]})}
 }catch{return bad()}
});
