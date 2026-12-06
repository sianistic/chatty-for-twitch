$ErrorActionPreference = "Stop"
# Compatibility entry point; use the same deterministic packager as CI.
python3 (Join-Path $PSScriptRoot "package.py")
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
