# Publish Kings and Queens Clothz and More to GitHub
# Run this in PowerShell on a machine where Git is installed.

$ErrorActionPreference = "Stop"
$repo = "https://github.com/adjeikingsford91-design/kings-and-queens-clothz-and-more.git"

# Find git
$git = $null
$gitCmd = Get-Command git -ErrorAction SilentlyContinue
if ($gitCmd) { $git = $gitCmd.Source }
if (-not $git) {
  $candidates = @(
    "$env:ProgramFiles\Git\cmd\git.exe",
    "$env:ProgramFiles\Git\bin\git.exe",
    "$env:LocalAppData\Programs\Git\cmd\git.exe",
    "${env:ProgramFiles(x86)}\Git\cmd\git.exe"
  )
  foreach ($c in $candidates) { if (Test-Path $c) { $git = $c; break } }
}
if (-not $git) {
  throw "Git was not found. Install Git for Windows or open Git Bash, then run the commands in README.md."
}

Set-Location $PSScriptRoot

if (-not (Test-Path ".git")) {
  & $git init
}

& $git add index.html styles.css app.js README.md publish-to-github.ps1

# Commit (skip if nothing changed)
$changes = & $git status --porcelain
if ($changes) {
  & $git commit -m "Initial Kings and Queens Clothz and More website"
} else {
  Write-Host "No file changes to commit."
}

& $git branch -M main

$remotes = @(& $git remote)
if ($remotes -contains "origin") {
  & $git remote set-url origin $repo
} else {
  & $git remote add origin $repo
}

Write-Host ""
Write-Host "Pushing to GitHub..."
Write-Host "If prompted, sign in to GitHub in the browser/credential manager."
Write-Host "If asked for a password, use a GitHub Personal Access Token (not your GitHub password)."
Write-Host ""

& $git push -u origin main

Write-Host ""
Write-Host "Done. Repo: $repo"
