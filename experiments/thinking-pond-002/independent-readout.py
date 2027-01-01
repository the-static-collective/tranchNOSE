"""Independent numerical audit of exported synthetic sessions.
Requires NumPy only for this optional verification. Never authenticates physical capture."""
import json, sys
from pathlib import Path
import numpy as np
p=Path(sys.argv[1])
data=[json.loads(f.read_text()) for f in sorted(p.glob('*.json'))]
assert len(data)==14 and all(s['origin']=='synthetic-wave-v1' for s in data)
def feature(trial):
 t=np.array([f['t'] for f in trial['frames']]);v=np.array([f['y'] for f in trial['frames']],dtype=float).reshape(-1,8,8)
 base=v[(0<=t)&(t<500)].mean(axis=0)
 return np.concatenate([(v[(a<=t)&(t<b)].mean(axis=0)-base).reshape(4,2,4,2).mean(axis=(1,3)).ravel() for a,b in [(1850,2350),(2350,2850),(2850,3350)]])
def collect(c,split):
 ts=[t for s in data if s['condition']==c and s['split']==split for t in s['trials']]
 x=np.array([feature(t) for t in ts]);bits=np.array([t['bits'] for t in ts])
 return x,bits
def learn(x,y):
 mu=x.mean(axis=0);std=np.maximum(.5,x.std(axis=0))
 xx=np.column_stack([np.ones(len(x)),(x-mu)/std])
 reg=4*np.eye(xx.shape[1]);reg[0,0]=0
 w=np.linalg.solve(xx.T@xx+reg,xx.T@y)
 return lambda v:(np.column_stack([np.ones(len(v)),(v-mu)/std])@w>=.5).astype(int)
water,b=collect('water','train');odd=lambda b:b[:,0]^b[:,1]
read=learn(water,odd(b));first=learn(water,b[:,0]);second=learn(water,b[:,1])
results={}
for c in ['water','dry','sham','geometry']:
 x,y=collect(c,'holdout');target=odd(y)
 model=learn(*[collect(c,'train')[0],odd(collect(c,'train')[1])]) if c!='geometry' else None
 mixed=target==1
 results[c]={'waterParityCorrect':int((read(x)==target).sum()),'withinConditionCorrect':int((model(x)==target).sum()) if model else None,
             'orderMixedCorrect':int((first(x[mixed])==y[mixed,0]).sum()),'fourClassCorrect':int(((first(x)==y[:,0])&(second(x)==y[:,1])).sum()),'n':len(x)}
main=json.loads(Path(sys.argv[2]).read_text())['results']
for c,r in results.items():
 assert r['waterParityCorrect']==main[c]['waterTrainedParity']['correct']
 assert r['orderMixedCorrect']==main[c]['orderOnMixed']['correct']
 assert r['fourClassCorrect']==main[c]['fourClassCorrect']
 if r['withinConditionCorrect'] is not None: assert r['withinConditionCorrect']==main[c]['withinConditionParity']['correct']
print(json.dumps({'status':'PASS','boundary':'Independent NumPy audit of numerical synthetic fixtures, not physical evidence.','results':results},indent=2))
