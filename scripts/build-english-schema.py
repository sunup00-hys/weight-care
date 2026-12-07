import json,pathlib,sys,copy
root=pathlib.Path(__file__).resolve().parents[1]
S={'type':'string','maxLength':5000}; T={**S,'minLength':1,'pattern':r'\S'}; D={'type':'string','format':'date','pattern':r'^\d{4}-\d{2}-\d{2}$'}
B={'type':'boolean'}; P={'type':'number','minimum':0,'maximum':100}
def enum(*x):return {'enum':list(x)}
def arr(x):return {'type':'array','items':x,'maxItems':300}
def obj(p,req=None):return {'type':'object','properties':p,'required':list(p) if req is None else req,'additionalProperties':False}
st=enum('planned','learning','review','learned','mastered','deferred')
score=obj({'score':P,'questions':{'type':'integer','minimum':1,'maximum':100},'criterion':T,'difficulty':T,'evidence':T})
shapes={
'lesson':obj({'minutes':{'type':'integer','minimum':1,'maximum':240},'planned_topic':S,'actual_topic':T,'topic_changed':B,'content':T,'words':arr({'type':'string','maxLength':1000}),'expressions':arr({'type':'string','maxLength':1000}),'grammar':S,'corrections':arr(obj({'wrong':T,'correct':T,'reason':T})),'sentences':arr(obj({'text':T,'eligible':B,'outcome':enum('independent','hint','explanation','repeat','incomplete'),'reason':S})),'achievement':{'anyOf':[P,{'type':'null'}]},'attitude':S,'strengths':S,'needs':S,'parent_guidance':S,'next_topic':S,'review':arr({'type':'string','maxLength':1000})}),
'assessment':obj({'type':enum('initial','weekly','monthly'),'rubric_id':T,'difficulty':T,'evidence':T,'scores':obj({k:score for k in ['vocabulary','grammar','construction','listening','fluency','transfer']},[])}),
'curriculum':obj({'week':{'type':'integer','minimum':1,'maximum':12},'topic':T,'goal':T,'diagnosis_basis':T,'status':st,'defer_reason':S}),
'item':obj({'type':enum('expression','grammar'),'text':T,'first_date':D,'status':st,'attempts':arr(obj({'date':D,'correct':B,'hint':B,'novel':B,'repeated':B}))}),
'level':obj({'level':{'type':'integer','minimum':1,'maximum':7},'reason':T,'assessment_id':T,'construction_evidence':T,'grammar_evidence':T,'conversation_evidence':T}),
'report':obj({'period':enum('weekly','monthly'),'start':D,'end':D,'teacher_opinion':T,'parent_guidance':T,'strategy':T,'observed_attitude':T,'strengths':T,'recurring_errors':T}),
'profile':obj({'display_name':T,'grade':{'type':'integer','minimum':1,'maximum':6},'diagnosis':S})}
# v2 adds evidence without invalidating existing v1 records.
shapes['lesson']['properties']['minutes']={'anyOf':[{'type':'integer','minimum':1,'maximum':240},{'type':'null'}]}
extras={
 'lesson':{'completion':enum('completed','interrupted'),'started_at':{'type':['string','null'],'format':'date-time'},'ended_at':{'type':['string','null'],'format':'date-time'},'duration_evidence':S,'achievement_rubric':S,'achievement_scores':obj({k:obj({'score':P,'criterion':T,'difficulty':T,'questions':{'type':'integer','minimum':1,'maximum':100},'hint':B,'evidence':T}) for k in ['understanding','independence','usage','transfer']},[])},
 'curriculum':{'completed_on':{'anyOf':[D,{'type':'null'}]}},
 'level':{'next_goal':S}
}
for kind,props in extras.items():shapes[kind]['properties'].update(props)
for field in ['hint','rubric_version']:score['properties'][field]=B if field=='hint' else T
shapes['lesson']['properties']['sentences']['items']['properties']['sentence_id']={'type':'string','minLength':1,'maxLength':120}
shapes['item']['properties']['attempts']['items']['properties']['attempt_id']={'type':'string','minLength':1,'maxLength':120}
variants=[]
for kind,data in shapes.items():
 variants.append(obj({'kind':{'const':kind},'id':{'type':'string','pattern':r'^[A-Za-z0-9][A-Za-z0-9_.:-]{5,119}$'},'child':enum('seojun','chaewon'),'date':D,'data':data,'is_example':{'const':False},'expected_version':{'type':'integer','minimum':1}},['kind','id','child','date','data']))
record={'oneOf':variants}
bundle={'$schema':'http://json-schema.org/draft-07/schema#','title':'Family English import v2 (v1 compatible)',**obj({'schema_version':{'enum':[1,2]},'is_example':{'const':False},'records':{'type':'array','minItems':1,'maxItems':100,'items':record}},['schema_version','records'])}
(root/'english-output.schema.json').write_text(json.dumps(bundle,ensure_ascii=False,indent=2)+'\n')
adultVariants=copy.deepcopy(variants)
for v in adultVariants:
 v['properties']['child']={'const':'youngsun'}
 kind=v['properties']['kind']['const'];d=v['properties']['data'];props=d['properties']
 if kind=='lesson':
  props.update({'business_content':S,'travel_content':S,'confidence':obj({'burden_before':{'type':['number','null'],'minimum':0,'maximum':10},'burden_after':{'type':['number','null'],'minimum':0,'maximum':10},'speaking':{'type':['number','null'],'minimum':0,'maximum':10},'self_reported':B})})
  d['required']+=['business_content','travel_content','confidence']
  props['sentences']['items']['properties'].update({'domain':enum('business','travel','common'),'expansion_level':{'type':['integer','null'],'minimum':1,'maximum':7}})
  props['sentences']['items']['required']+=['domain']
 if kind=='assessment':
  domain=obj({'rubric_id':T,'difficulty':T,'evidence':T,'scores':copy.deepcopy(props['scores'])})
  props.update({'scoring_model':{'const':'adult-v1'},'domain_scores':obj({'business':domain,'travel':domain},[]),'cefr':{'anyOf':[{'type':'null'},obj({'level':enum('A1','A2','B1','B2','C1','C2'),'evidence':T})]}})
  d['required']+=['scoring_model']
 if kind in ('item','curriculum'):
  props['domain']=enum('business','travel','common');d['required']+=['domain']
 if kind=='item':
  props.update({'meaning':S,'example':S,'grammar':S});props['type']=enum('word','expression','grammar')
 if kind=='profile':
  props['grade']={'type':'null'}
adultRecord={'oneOf':adultVariants}
adultBundle={'$schema':'http://json-schema.org/draft-07/schema#','title':'Family adult English v3',**obj({'schema_version':{'const':3},'is_example':{'const':False},'records':{'type':'array','minItems':1,'maxItems':100,'items':adultRecord}},['schema_version','records'])}
(root/'adult-english-output.schema.json').write_text(json.dumps(adultBundle,ensure_ascii=False,indent=2)+'\n')
if '--record-schema' in sys.argv:(root/'scripts/english-family-record-schema.tmp.json').write_text(json.dumps({'oneOf':variants+adultVariants},ensure_ascii=False,separators=(',',':')))
if '--record-schema' in sys.argv:(root/'scripts/english-record-schema.tmp.json').write_text(json.dumps(record,ensure_ascii=False,separators=(',',':')))
