<#
.SYNOPSIS
Publishes NoInfoAssistant 1.0.0 to GitHub using a real token and real build artifacts.
.DESCRIPTION
Does NOT create fake assets. Every required binary must exist and be non-empty.
.EXAMPLE
$env:GH_TOKEN = "github_pat_xxx"
.\scripts\publish-release.ps1 -RepoUrl "https://github.com/OWNER/REPOSITORY.git"
#>
param(
  [Parameter(Mandatory = $true)][string]$RepoUrl,
  [string]$Tag = 'v1.0.0',
  [string]$AssetsDir = 'release-assets'
)

$ErrorActionPreference = 'Stop'
$token = $env:GH_TOKEN
if (-not $token) { throw 'Set GH_TOKEN environment variable with repo/contents:write permissions.' }
if ($RepoUrl -match 'OWNER|REPOSITORY') { throw 'Replace OWNER/REPOSITORY with the real repository URL.' }

$ownerRepo = ($RepoUrl -replace '^https://github.com/', '' -replace '\.git$', '')
$parts = $ownerRepo -split '/'
if ($parts.Count -ne 2) { throw "Cannot parse owner/repository from: $RepoUrl" }
$owner, $repo = $parts

$required = @(
  'NoInfoAssistant-Setup-1.0.0.exe',
  'NoInfoAssistant-Portable-1.0.0.exe',
  'NoInfoAssistant-1.0.0.apk',
  'NoInfoAssistant-1.0.0.aab'
)
foreach ($f in $required) {
  $p = Join-Path $AssetsDir $f
  if (-not (Test-Path $p) -or (Get-Item $p).Length -eq 0) { throw "Missing or empty real artifact: $p. Build it first; no placeholders allowed." }
}

$existing = git remote get-url origin 2>$null
if (-not $existing) {
  git remote add origin $RepoUrl
} elseif ($existing -ne $RepoUrl) {
  throw "origin already points to $existing. Refusing to change it automatically."
}

git push -u origin main
git push origin $Tag

node scripts/generate-checksums.mjs (Join-Path $AssetsDir 'checksums.txt')

$headers = @{ Authorization = "Bearer $token"; 'X-GitHub-Api-Version' = '2022-11-28'; 'User-Agent' = 'NoInfoAssistant-release' }
$body = @{
  tag_name = $Tag
  name = 'NoInfoAssistant 1.0.0 — First Official Release'
  body = (Get-Content '.github/RELEASE_DESCRIPTION.md' -Raw -Encoding UTF8)
  draft = $false
  prerelease = $false
} | ConvertTo-Json -Depth 5

$release = Invoke-RestMethod -Method Post -Headers $headers -Uri "https://api.github.com/repos/$owner/$repo/releases" -Body $body -ContentType 'application/json'
Write-Host "Created release: $($release.html_url)"

$files = $required + @('checksums.txt', 'CHANGELOG.md', 'README-RELEASE.md')
foreach ($f in $files) {
  $p = if (Test-Path (Join-Path $AssetsDir $f)) { Join-Path $AssetsDir $f } else { $f }
  if (-not (Test-Path $p)) { Write-Warning "Skipping missing optional file: $f"; continue }
  $name = Split-Path $p -Leaf
  $uploadUrl = $release.upload_url -replace '\{\?name,label\}', "?name=$name"
  Invoke-RestMethod -Method Post -Headers $headers -Uri $uploadUrl -InFile $p -ContentType 'application/octet-stream' | Out-Null
  Write-Host "Uploaded: $name"
}
Write-Host "PUBLISHED: $($release.html_url)"
