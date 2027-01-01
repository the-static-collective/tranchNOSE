from pathlib import Path
import hashlib,json
p=Path(__file__).resolve().parent
pins=json.loads((p/'PINS.json').read_text())
for v in pins:
 b=(p/v['file']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==v['sha256'], v['file']
 assert hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==v['blob'],v['file']
print(f'PASS: {len(pins)} inherited files match both source Git blobs and SHA-256')
