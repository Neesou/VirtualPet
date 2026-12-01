# VirtualPet: normalize text files to UTF-8 without BOM safely
$ErrorActionPreference = 'Stop'
$Root = (Get-Location).Path
$Extensions = @('.py','.html','.htm','.css','.js','.json','.md','.txt','.ps1','.yml','.yaml','.toml','.ini','.xml','.sql')
$ExcludedDirs = @('.venv','venv','.git','node_modules','backups','__pycache__')
$BackupRoot = Join-Path $Root ('backups\encoding_' + (Get-Date -Format 'yyyyMMdd_HHmmss'))
$Utf8Strict = New-Object System.Text.UTF8Encoding($false, $true)
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$Windows1252 = [System.Text.Encoding]::GetEncoding(1252)

Write-Host "Project: $Root" -ForegroundColor Cyan
$files = Get-ChildItem -Path $Root -Recurse -File | Where-Object {
    $Extensions -contains $_.Extension.ToLowerInvariant() -and
    -not ($ExcludedDirs | Where-Object { $_ -and $_.FullName -match ('[\\/]' + [regex]::Escape($_) + '[\\/]') })
}
$changed = 0; $skipped = 0; $empty = 0
foreach ($file in $files) {
    $bytes = [System.IO.File]::ReadAllBytes($file.FullName)
    if ($null -eq $bytes -or $bytes.Length -eq 0) { $empty++; continue }
    # Strip UTF-8 BOM if present; otherwise test strict UTF-8 first.
    $start = 0
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF) { $start = 3 }
    if ($start -lt $bytes.Length) {
        $payload = New-Object byte[] ($bytes.Length - $start)
        [Array]::Copy($bytes, $start, $payload, 0, $payload.Length)
    } else { $payload = [byte[]]@() }
    try { $text = $Utf8Strict.GetString($payload); $wasUtf8 = $true }
    catch { $text = $Windows1252.GetString($payload); $wasUtf8 = $false }
    $newBytes = $Utf8NoBom.GetBytes($text)
    $same = $wasUtf8 -and ($start -eq 0) -and ($bytes.Length -eq $newBytes.Length)
    if ($same) {
        for ($i=0; $i -lt $bytes.Length; $i++) { if ($bytes[$i] -ne $newBytes[$i]) { $same = $false; break } }
    }
    if ($same) { $skipped++; continue }
    $relative = $file.FullName.Substring($Root.Length).TrimStart('\','/')
    $backupPath = Join-Path $BackupRoot $relative
    $backupDir = Split-Path $backupPath -Parent
    if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Path $backupDir -Force | Out-Null }
    Copy-Item -LiteralPath $file.FullName -Destination $backupPath -Force
    [System.IO.File]::WriteAllBytes($file.FullName, $newBytes)
    $changed++
    Write-Host "Converted: $relative" -ForegroundColor Yellow
}
Write-Host "`nFinished. Changed: $changed | Already UTF-8: $skipped | Empty skipped: $empty" -ForegroundColor Green
if ($changed -gt 0) { Write-Host "Backups: $BackupRoot" -ForegroundColor Cyan }
