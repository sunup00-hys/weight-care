import json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
S={'type':'string','maxLength':5000}; T={**S,'minLength':1,'pattern':r'\S'}; D={'type':'string','format':'date','pattern':r'^\d{4}-\d{2}-\d{2}$'}
B={'type':'boolean'}; P={'type':'number','minimum':0,'maximum':100}
def enum(*x):return {'enum':list(x)}
def arr(x):return {'type':'array','items':x,'maxItems':300}
def obj(p,req=None):return {'type':'object','properties':p,'required':list(p) if req is None else req,'additionalProperties':False}
st=enum('planned','learning','review','mastered','deferred')
score=obj({'score':P,'questions':{'type':'integer','minimum':1,'maximum':100},'criterion':T,'difficulty':T,'evidence':T})
shapes={
'lesson':obj({'minutes':{'type':'integer','minimum':1,'maximum':240},'planned_topic':S,'actual_topic':T,'topic_changed':B,'content':T,'words':arr({'type':'string','maxLength':1000}),'expressions':arr({'type':'string','maxLength':1000}),'grammar':S,'corrections':arr(obj({'wrong':T,'correct':T,'reason':T})),'sentences':arr(obj({'text':T,'eligible':B,'outcome':enum('independent','hint','explanation','repeat','incomplete'),'reason':S})),'achievement':{'anyOf':[P,{'type':'null'}]},'attitude':S,'strengths':S,'needs':S,'parent_guidance':S,'next_topic':S,'review':arr({'type':'string','maxLength':1000})}),
'assessment':obj({'type':enum('initial','weekly','monthly'),'rubric_id':T,'difficulty':T,'evidence':T,'scores':obj({k:score for k in ['vocabulary','grammar','construction','listening','fluency','transfer']},[])}),
'curriculum':obj({'week':{'type':'integer','minimum':1,'maximum':12},'topic':T,'goal':T,'diagnosis_basis':T,'status':st,'defer_reason':S}),
'item':obj({'type':enum('expression','grammar'),'text':T,'first_date':D,'status':st,'attempts':arr(obj({'date':D,'correct':B,'hint':B,'novel':B,'repeated':B}))}),
'level':obj({'level':{'type':'integer','minimum':1,'maximum':7},'reason':T,'assessment_id':T,'construction_evidence':T,'grammar_evidence':T,'conversation_evidence':T}),
'report':obj({'period':enum('weekly','monthly'),'start':D,'end':D,'teacher_opinion':T,'parent_guidance':T,'strategy':T,'observed_attitude':T,'strengths':T,'recurring_errors':T}),
'profile':obj({'display_name':T,'grade':{'type':'integer','minimum':1,'maximum':6},'diagnosis':S})}
variants=[]
for kind,data in shapes.items():
 variants.append(obj({'kind':{'const':kind},'id':{'type':'string','pattern':r'^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$'},'child':enum('seojun','chaewon'),'date':D,'data':data,'is_example':{'const':False}},['kind','id','child','date','data']))
record={'oneOf':variants}
bundle={'$schema':'http://json-schema.org/draft-07/schema#','title':'Family English import v1',**obj({'schema_version':{'const':1},'is_example':{'const':False},'records':{'type':'array','minItems':1,'maxItems':100,'items':record}},['schema_version','records'])}
(root/'english-output.schema.json').write_text(json.dumps(bundle,ensure_ascii=False,indent=2)+'\n')
(root/'scripts/english-record-schema.tmp.json').write_text(json.dumps(record,ensure_ascii=False,separators=(',',':')))
