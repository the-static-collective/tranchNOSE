"""Independent recovery probe using the original simulate() only; no native receipt-harness claim."""
from pathlib import Path
import importlib.util,json,copy,hashlib
P=Path(__file__).parent
f=P/'sources/tranchNOSE-PR3/experiments/001a/dynamics.py'
pin=next(x for x in json.loads((P/'PINS.json').read_text()) if x['file']==str(f.relative_to(P)))
assert hashlib.sha256(f.read_bytes()).hexdigest()==pin['sha256']
spec=importlib.util.spec_from_file_location('recovered_native_dynamics',f)
d=importlib.util.module_from_spec(spec);spec.loader.exec_module(d)
m=json.loads((f.parent/'synthetic_manifest.json').read_text())
out=[]
for label,rec,elec in [('A',False,False),('B',True,False),('C',True,True)]:
 for target in d.BASIN_NAMES:
  x=copy.deepcopy(m);x['condition'].update(label=label,field_recurrence=rec,electronic_reconstruction=elec);x['inputs']['target']=target
  a=d.simulate(x,[]);assert d.simulate(x,[])==a
  loss=d.simulate(x,[{'step':5,'order':0,'type':'node_remove','parameters':{'magnitude_ppm':0}}])
  assert sum(loss['active_nodes'])==7
  out.append({'condition':label,'target':target,'baseline_winner':a['winning_basin'],'baseline_overlap':a['final_overlap'][target],'node_loss_winner':loss['winning_basin'],'node_loss_overlap':loss['final_overlap'][target],'node_loss_converged':loss['converged']})
assert all(x['baseline_winner'] is None for x in out if x['condition']=='A')
assert all(x['node_loss_winner']==x['target'] for x in out if x['condition']=='B')
(P/'receipts/DIRECT-DYNAMICS.json').write_text(json.dumps({'boundary':'Original deterministic field dynamics only; full source-pinned receipt harness is unrun due missing rfc8785 dependency; no physical field or hardware proof.','source':pin,'results':out},indent=2))
print('PASS original simulate(): 12 A/B/C-target pairs, 12 node-loss probes, exact repeated baseline; B retains intended basin in all four declared targets, A loses it.')
