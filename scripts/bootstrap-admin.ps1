param(
  [string]$ApiBase = "http://localhost:4000"
)

$ErrorActionPreference = "Stop"

Write-Host "Create the first PERSPECTIVES administrator" -ForegroundColor Cyan
Write-Host "This works only while the API is running and no admin account exists."

$adminName = Read-Host "Administrator name"
$adminEmail = Read-Host "Administrator email"
$bootstrapKeySecure = Read-Host "ADMIN_BOOTSTRAP_KEY from the project .env" -AsSecureString
$adminPasswordSecure = Read-Host "New administrator password" -AsSecureString

$networkCredential = [System.Net.NetworkCredential]::new("", $bootstrapKeySecure)
$bootstrapKey = $networkCredential.Password
$networkCredential = [System.Net.NetworkCredential]::new("", $adminPasswordSecure)
$adminPassword = $networkCredential.Password

try {
  $payload = @{
    name = $adminName.Trim()
    email = $adminEmail.Trim().ToLowerInvariant()
    password = $adminPassword
  } | ConvertTo-Json -Compress

  $result = Invoke-RestMethod `
    -Method Post `
    -Uri "$($ApiBase.TrimEnd('/'))/api/auth/admin/bootstrap" `
    -Headers @{ "x-admin-bootstrap-key" = $bootstrapKey } `
    -ContentType "application/json" `
    -Body $payload `
    -TimeoutSec 20

  if (-not $result.user -or $result.user.role -ne "admin") {
    throw "The server did not confirm administrator creation."
  }

  Write-Host "Initial administrator created. Sign in at http://localhost:5174/login using the new email and password." -ForegroundColor Green
  Write-Host "Then open http://localhost:5174/admin/dashboard and review the verification queue."
}
catch {
  Write-Error "Administrator setup failed. Confirm the API is running, the bootstrap key is correct, and no administrator account already exists. No credentials were printed."
  exit 1
}
finally {
  $bootstrapKey = $null
  $adminPassword = $null
  $payload = $null
  $bootstrapKeySecure.Dispose()
  $adminPasswordSecure.Dispose()
}
