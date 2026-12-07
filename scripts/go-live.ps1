# Puts the full store live on shop.melton-g.com (replaces the "coming soon" page), then asks
# for the production secrets and checks the live site. Run from the repo root, on purpose only:
#   powershell -ExecutionPolicy Bypass -File scripts\go-live.ps1
# Secrets are typed into wrangler's prompt (never stored in the repo or the shell history).
# Admin access (Cloudflare Access) is in wrangler.jsonc vars and needs nothing here.
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)
$certs = Join-Path $env:USERPROFILE ".certs\cato-root.pem"
if (Test-Path $certs) { $env:NODE_EXTRA_CA_CERTS = $certs }
$site = "https://shop.melton-g.com"
$worker = "melton-shop"

Write-Host ""
Write-Host "This replaces the 'coming soon' page on $site with the full store." -ForegroundColor Yellow
$answer = Read-Host "Type LIVE to continue"
if ($answer -ne "LIVE") { Write-Host "Stopped. Nothing changed."; exit 1 }

Write-Host "`n[1/4] Tests" -ForegroundColor Cyan
npx vitest run
if ($LASTEXITCODE -ne 0) { throw "Tests failed - nothing was deployed." }

Write-Host "`n[2/4] Build and deploy" -ForegroundColor Cyan
npx --yes wrangler@4 d1 migrations apply melton-shop --remote
if ($LASTEXITCODE -ne 0) { throw "Database migrations failed - nothing was deployed." }
npm run deploy:live
if ($LASTEXITCODE -ne 0) { throw "Deploy failed. The previous version is still live." }

Write-Host "`n[3/4] Production secrets (paste each value when asked)" -ForegroundColor Cyan
$existing = (npx --yes wrangler@4 secret list --name $worker | Out-String)
$secrets = [ordered]@{
  "SUMIT_COMPANY_ID" = "SUMIT company number of the REAL business (not the test business)"
  "SUMIT_API_KEY"    = "SUMIT private API key of the REAL business"
  "REPORT_TO"        = "Gmail address that receives the daily report (must be a verified Email Routing destination)"
}
foreach ($name in $secrets.Keys) {
  if ($existing -match "`"$name`"") {
    $again = Read-Host "$name is already set. Replace it? (y/N)"
    if ($again -ne "y") { continue }
  }
  Write-Host "$name - $($secrets[$name])"
  npx --yes wrangler@4 secret put $name --name $worker
}

Write-Host "`n[4/4] Checks" -ForegroundColor Cyan
function Test-Url($path, $expect, $contains = "") {
  try {
    $r = Invoke-WebRequest -Uri "$site$path" -UseBasicParsing -MaximumRedirection 0 -ErrorAction Stop
    $code = [int]$r.StatusCode; $body = $r.Content
  } catch {
    $code = [int]$_.Exception.Response.StatusCode; $body = ""
  }
  $ok = ($code -eq $expect) -and ($contains -eq "" -or $body -match [regex]::Escape($contains))
  $mark = if ($ok) { "OK  " } else { "FAIL" }
  Write-Host ("{0} {1} -> {2}" -f $mark, $path, $code) -ForegroundColor $(if ($ok) { "Green" } else { "Red" })
}
Test-Url "/" 200 "google-site-verification"
Test-Url "/api/health" 200 '"db":true'
Test-Url "/catalog" 200
Test-Url "/sitemap.xml" 200 "<urlset"
Test-Url "/google-feed.xml" 200 "<rss"
Test-Url "/robots.txt" 200 "Sitemap:"
Write-Host "`nNow check by hand: $site/admin (sign in with Google), a product page, a quote request, and the language switch." -ForegroundColor Yellow
Write-Host "To go back to the 'coming soon' page:  npx wrangler deploy --config coming-soon/wrangler.jsonc"
