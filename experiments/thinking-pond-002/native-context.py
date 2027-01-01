"""Machine Weather adapter for operator-supplied, typed ambient records only."""
import argparse,importlib.util,json,hashlib
from pathlib import Path
P=Path(__file__).resolve().parent
p=P/'sources/tranchNOSE-PR4/experiments/machine_weather_001.py'
pin=next(x for x in json.loads((P/'PINS.json').read_text()) if x['file']==str(p.relative_to(P)))
if hashlib.sha256(p.read_bytes()).hexdigest()!=pin['sha256']: raise SystemExit('Native source hash mismatch')
spec=importlib.util.spec_from_file_location('native_weather',p);w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w)
a=argparse.ArgumentParser(description=__doc__)
sub=a.add_subparsers(dest='command',required=True)
o=sub.add_parser('observe');o.add_argument('window_json',type=Path)
c=sub.add_parser('compare');c.add_argument('first',type=Path);c.add_argument('second',type=Path)
args=a.parse_args()
def read(p):return json.loads(p.read_text())
if args.command=='observe':r=w.observe_window(read(args.window_json))
else:
 # Compare only freshly validated native records, never trusting an imported digest.
 r=w.compare_weather(w.observe_window(read(args.first)),w.observe_window(read(args.second)))
print(json.dumps(r,indent=2,allow_nan=False))
