"""Issue a private Forma workspace. The file is the credential, never publish it."""
import subprocess, os, json, pathlib, hashlib, secrets, sys, urllib.request
project = 'pl-theory-vooidtos'
if len(sys.argv)!=2:
    raise SystemExit('usage: python3 issue-invite.py /path/outside/repo/new-private-file')
p=pathlib.Path(sys.argv[1]).expanduser().resolve()
if p.is_relative_to(pathlib.Path(__file__).resolve().parents[1]):
    raise SystemExit('Choose a private path outside the repository')
auth=subprocess.check_output(['gcloud','auth','print-access-token'],text=True).strip()
code='forma_'+secrets.token_hex(32)
user=hashlib.sha256(code.encode()).hexdigest()
endpoint=f'https://firestore.googleapis.com/v1/projects/{project}/databases/(default)/documents/invites?documentId={user}'
headers={'Authorization':'Bearer '+auth,'Content-Type':'application/json','x-goog-user-project':project}
p.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
with os.fdopen(os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'w') as f:
    body=json.dumps({'fields':{'active':{'booleanValue':True}}}).encode()
    urllib.request.urlopen(urllib.request.Request(endpoint,data=body,headers=headers),timeout=20).close()
    f.write(code+'\n')
print('Created workspace',user[:10])
