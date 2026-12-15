$ErrorActionPreference = 'Stop'
$secret = Read-Host 'QQ SMTP authorization code (hidden)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $env:KIKI_SETUP_CODE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()
  & node (Join-Path $PSScriptRoot 'configure-mail.mjs')
  $result = $LASTEXITCODE
} finally {
  Remove-Item Env:KIKI_SETUP_CODE -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
exit $result
