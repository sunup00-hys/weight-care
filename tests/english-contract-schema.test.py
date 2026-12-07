import json,pathlib,copy
from jsonschema import Draft202012Validator,FormatChecker
root=pathlib.Path(__file__).resolve().parents[1]
fixtures=json.loads(pathlib.Path('/tmp/english-contract-validation-fixtures.json').read_text())
validators=[Draft202012Validator(json.loads((root/name).read_text()),format_checker=FormatChecker()) for name in ['english-gpt-output.schema.json','adult-english-gpt-output.schema.json']]
for v in validators:v.check_schema(v.schema)
for b in fixtures['fixtures']:validators[b['schema_version']==3].validate(b)
for b in [fixtures['trueWithoutValues'],fixtures['falseWithValue']]:assert not validators[1].is_valid(b)
for original in fixtures['fixtures']:
 v=validators[original['schema_version']==3]
 def missing(x,path):
  z=copy.deepcopy(x);o=z
  for k in path[:-1]:o=o[k]
  del o[path[-1]]
  assert not v.is_valid(z),str(path)
 for i,r in enumerate(original['records']):
  base=['records',i,'data'];d=r['data'];kind=r['kind']
  if kind=='lesson':
   for k in ['completion','started_at','ended_at','duration_evidence','achievement_rubric','achievement_scores']:missing(original,base+[k])
   for j,s in enumerate(d['sentences']):
    missing(original,base+['sentences',j,'sentence_id'])
    if r['child']=='youngsun':missing(original,base+['sentences',j,'expansion_level'])
  if kind=='item':
   for j,a in enumerate(d['attempts']):missing(original,base+['attempts',j,'attempt_id'])
  if kind=='assessment':
   for k in d['scores']:
    for field in ['hint','rubric_version']:missing(original,base+['scores',k,field])
 bad=copy.deepcopy(original);bad['records'].append(copy.deepcopy(bad['records'][0]));bad['records'][-1]['id']='second-lesson';assert not v.is_valid(bad)
 bad=copy.deepcopy(original);bad['records']=[bad['records'][1]];assert not v.is_valid(bad)
 bad=copy.deepcopy(original);bad['is_example']=True;assert not v.is_valid(bad)
 if original['schema_version']==2:
  bad=copy.deepcopy(original);bad['schema_version']=1;assert not v.is_valid(bad)
  bad=copy.deepcopy(original);bad['records'][1]['child']='chaewon' if bad['records'][0]['child']=='seojun' else 'seojun';assert not v.is_valid(bad)
compat=Draft202012Validator(json.loads((root/'english-output.schema.json').read_text()),format_checker=FormatChecker());compat.validate(fixtures['legacy'])
print('PASS generated JSON Schemas: all required-path deletions, exact one lesson, child isolation, example refusal, confidence and v1 compatibility.')

with_level=copy.deepcopy(fixtures['fixtures'][0]);with_level['records'].append(fixtures['levelRecord']);validators[0].validate(with_level)
del with_level['records'][-1]['data']['next_goal'];assert not validators[0].is_valid(with_level)
