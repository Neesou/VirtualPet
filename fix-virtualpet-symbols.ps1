# VirtualPet: repair common mojibake in text files. ASCII-only source.
$ErrorActionPreference = 'Stop'
$Root = $PSScriptRoot
$Timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Backup = Join-Path $Root "backups\symbols_$Timestamp"
$Extensions = @('.py','.html','.htm','.js','.css','.json','.md','.txt','.ps1','.yml','.yaml','.toml')
$ExcludeDirs = @('.git','.venv','venv','node_modules','backups','__pycache__')

function U([int[]]$Codes) { return -join ($Codes | ForEach-Object { [char]$_ }) }
# Build replacement pairs using Unicode code points so this script itself is ASCII-only.
$Pairs = @(
  @{ Bad=(U @(0x00C3,0x00A4)); Good=(U @(0x00E4)) }, # ae
  @{ Bad=(U @(0x00C3,0x00B6)); Good=(U @(0x00F6)) }, # oe
  @{ Bad=(U @(0x00C3,0x00BC)); Good=(U @(0x00FC)) }, # ue
  @{ Bad=(U @(0x00C3,0x009F)); Good=(U @(0x00DF)) }, # ss
  @{ Bad=(U @(0x00C3,0x0084)); Good=(U @(0x00C4)) }, # AE
  @{ Bad=(U @(0x00C3,0x0096)); Good=(U @(0x00D6)) }, # OE
  @{ Bad=(U @(0x00C3,0x009C)); Good=(U @(0x00DC)) }, # UE
  @{ Bad=(U @(0x00E2,0x0080,0x0093)); Good=(U @(0x2013)) }, # en dash
  @{ Bad=(U @(0x00E2,0x0080,0x0094)); Good=(U @(0x2014)) }, # em dash
  @{ Bad=(U @(0x00E2,0x0080,0x0099)); Good=(U @(0x2019)) }, # right apostrophe
  @{ Bad=(U @(0x00E2,0x0080,0x0098)); Good=(U @(0x2018)) }, # left apostrophe
  @{ Bad=(U @(0x00E2,0x0080,0x009C)); Good=(U @(0x201C)) }, # left quote
  @{ Bad=(U @(0x00E2,0x0080,0x009D)); Good=(U @(0x201D)) }, # right quote
  @{ Bad=(U @(0x00E2,0x0080,0x00A6)); Good=(U @(0x2026)) }  # ellipsis
)

New-Item -ItemType Directory -Path $Backup -Force | Out-Null
$Changed = 0
$Files = Get-ChildItem -Path $Root -Recurse -File | Where-Object {
  $Extensions -contains $_.Extension.ToLowerInvariant() -and
  -not ($ExcludeDirs | Where-Object { $_ -and $_.FullName -like (Join-Path $Root "$_*") })
}
foreach ($File in $Files) {
  # Exclude files located under excluded folders reliably.
  $Relative = $File.FullName.Substring($Root.Length).TrimStart('\')
  if (($Relative -split '\\')[0] -in $ExcludeDirs) { continue }
  $Bytes = [System.IO.File]::ReadAllBytes($File.FullName)
  if ($Bytes.Length -eq 0) { continue }
  try {
    $Utf8Strict = New-Object System.Text.UTF8Encoding($false, $true)
    $Text = $Utf8Strict.GetString($Bytes)
  } catch {
    Write-Warning "Skip non-UTF8 file: $Relative"
    continue
  }
  $Original = $Text
  foreach ($Pair in $Pairs) { $Text = $Text.Replace($Pair.Bad, $Pair.Good) }
  if ($Text -cne $Original) {
    $Dest = Join-Path $Backup $Relative
    New-Item -ItemType Directory -Path (Split-Path $Dest -Parent) -Force | Out-Null
    Copy-Item -LiteralPath $File.FullName -Destination $Dest -Force
    [System.IO.File]::WriteAllText($File.FullName, $Text, (New-Object System.Text.UTF8Encoding($false)))
    Write-Host "Fixed: $Relative" -ForegroundColor Green
    $Changed++
  }
}
Write-Host "`nDone. Files changed: $Changed" -ForegroundColor Cyan
Write-Host "Backup: $Backup" -ForegroundColor Yellow
