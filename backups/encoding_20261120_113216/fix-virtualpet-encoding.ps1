$ErrorActionPreference = 'Stop'

$ProjectRoot = 'C:\DEV\VirtualPet'
if (-not (Test-Path $ProjectRoot)) {
    throw "Projektordner nicht gefunden: $ProjectRoot"
}

# Textdateien, die wir vereinheitlichen. Binärdateien (z. B. PNG) werden ausdrücklich ausgeschlossen.
$TextExtensions = @('.py', '.html', '.htm', '.css', '.js', '.json', '.md', '.txt', '.yml', '.yaml', '.toml', '.ps1', '.bat', '.sh', '.sql')
$ExcludeDirs = @('.venv', 'venv', '.git', 'node_modules', '__pycache__', 'backups')
$Files = Get-ChildItem -Path $ProjectRoot -File -Recurse | Where-Object {
    $TextExtensions -contains $_.Extension.ToLowerInvariant() -and
    -not ($ExcludeDirs | Where-Object { $_ -and $_.FullName -match ('[\\/]' + [regex]::Escape($_) + '[\\/]') })
}

if (-not $Files) {
    Write-Host 'Keine passenden Textdateien gefunden.' -ForegroundColor Yellow
    exit 0
}

$Stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$BackupDir = Join-Path $ProjectRoot "backups\encoding_$Stamp"
New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null

$Utf8NoBom = New-Object System.Text.UTF8Encoding($false, $true)
$Utf8WithReplacementFallback = New-Object System.Text.UTF8Encoding($false, $false)
$Converted = 0
$Skipped = 0

foreach ($File in $Files) {
    $Bytes = [System.IO.File]::ReadAllBytes($File.FullName)
    $HadBom = $Bytes.Length -ge 3 -and $Bytes[0] -eq 0xEF -and $Bytes[1] -eq 0xBB -and $Bytes[2] -eq 0xBF
    $Start = if ($HadBom) { 3 } else { 0 }
    $ContentBytes = if ($Start -lt $Bytes.Length) { $Bytes[$Start..($Bytes.Length - 1)] } else { [byte[]]@() }

    # Erst UTF-8 streng lesen. Falls eine Datei altes ANSI/Windows-1252 ist, als CP1252 lesen.
    try {
        $Text = $Utf8NoBom.GetString($ContentBytes)
    } catch {
        $Text = [System.Text.Encoding]::GetEncoding(1252).GetString($ContentBytes)
        Write-Host "Hinweis: $($File.FullName) war kein gültiges UTF-8; wurde als Windows-1252 eingelesen." -ForegroundColor Yellow
    }

    # Backup in relativer Projektstruktur ablegen.
    $Relative = $File.FullName.Substring($ProjectRoot.Length).TrimStart('\')
    $BackupFile = Join-Path $BackupDir $Relative
    $BackupParent = Split-Path -Parent $BackupFile
    New-Item -ItemType Directory -Path $BackupParent -Force | Out-Null
    Copy-Item -LiteralPath $File.FullName -Destination $BackupFile -Force

    # Einheitlich UTF-8 ohne BOM schreiben.
    [System.IO.File]::WriteAllText($File.FullName, $Text, $Utf8NoBom)
    $Converted++
}

Write-Host "`nEncoding vereinheitlicht: $Converted Textdateien (UTF-8 ohne BOM)." -ForegroundColor Green
Write-Host "Backups: $BackupDir" -ForegroundColor Cyan
Write-Host 'PNG/Bilder und andere Binärdateien wurden nicht verändert.' -ForegroundColor Green
Write-Host 'Bitte Dateien bei Bedarf neu laden und den Server neu starten.' -ForegroundColor Yellow
