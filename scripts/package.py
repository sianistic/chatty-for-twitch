"""Build deterministic, runtime-only Chrome Web Store archives (Python 3)."""
import hashlib
import json
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / "manifest.json").read_text())
version = manifest["version"]
package = json.loads((root / "package.json").read_text())
lock = json.loads((root / "package-lock.json").read_text())
assert version == package["version"] == lock["version"] == lock["packages"][""]["version"], "Version mismatch"
assert manifest["manifest_version"] == 3

files = [root / "manifest.json"]
for directory in ("src", "assets"):
    files.extend(p for p in (root / directory).rglob("*")
                 if p.is_file() and not any(part.startswith(".") for part in p.relative_to(root).parts))
files.sort(key=lambda p: p.relative_to(root).as_posix())
dist = root / "dist"
dist.mkdir(exist_ok=True)
archive = dist / f"canty-for-twitch-{version}.zip"
with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as output:
    for path in files:
        info = zipfile.ZipInfo(path.relative_to(root).as_posix(), (1980, 1, 1, 0, 0, 0))
        info.compress_type = zipfile.ZIP_DEFLATED
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        output.writestr(info, path.read_bytes(), compresslevel=9)
with zipfile.ZipFile(archive) as output:
    assert output.testzip() is None, "Corrupt ZIP"
    assert json.loads(output.read("manifest.json"))["version"] == version
# Retain the path consumed by the existing upload workflow and store guide.
(dist / "chatty-for-twitch.zip").write_bytes(archive.read_bytes())
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(dist / f"{archive.name}.sha256").write_text(f"{digest}  {archive.name}\n")
print(f"{archive}\nSHA-256: {digest}\nRuntime entries: {len(files)}")
