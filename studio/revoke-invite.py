"""Disable one code without erasing its research history or printing the code."""
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import urllib.request

if len(sys.argv) != 2:
    raise SystemExit("usage: python3 revoke-invite.py /path/to/private-code-file")

project = "pl-theory-vooidtos"
code = pathlib.Path(sys.argv[1]).expanduser().read_text().strip()
if not re.fullmatch("forma_[0-9a-f]{64}", code):
    raise SystemExit("Expected a Forma code file")
user = hashlib.sha256(code.encode()).hexdigest()
auth = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
url = (f"https://firestore.googleapis.com/v1/projects/{project}/databases/(default)"
       f"/documents/invites/{user}?currentDocument.exists=true&updateMask.fieldPaths=active")
req = urllib.request.Request(url, method="PATCH",
    data=json.dumps({"fields": {"active": {"booleanValue": False}}}).encode(),
    headers={"Authorization": "Bearer " + auth, "Content-Type": "application/json",
             "x-goog-user-project": project})
with urllib.request.urlopen(req, timeout=20) as response:
    if json.load(response)["fields"]["active"]["booleanValue"] is not False:
        raise SystemExit("Could not confirm revocation")
print("Disabled workspace", user[:10])
