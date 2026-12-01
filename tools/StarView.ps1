<#
    StarView Studio — запуск и остановка сервера без окна консоли.

    Запуск:  powershell -NoProfile -ExecutionPolicy Bypass -File tools\StarView.ps1
    Стоп:    powershell -NoProfile -ExecutionPolicy Bypass -File tools\StarView.ps1 -Stop
    Обычно скрипт вызывают StarView.vbs и "StarView Stop.vbs" (двойной клик).

    -NoBrowser — поднять сервер, но не открывать браузер (для проверок).
    -Quiet     — не показывать диалоговые окна (для проверок).
#>

param(
    [switch]$Stop,
    [switch]$NoBrowser,
    [switch]$Quiet
)

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$runDir = Join-Path $root ".run"
$pidFile = Join-Path $runDir "server.pid"
$outLog = Join-Path $runDir "server.log"
$errLog = Join-Path $runDir "server.err.log"

$port = 8000
$url = "http://127.0.0.1:$port/"
$healthUrl = "${url}api/health"
$startupTimeoutSec = 45

function Show-Message {
    param([string]$Text, [string]$Icon = "Information")
    if ($Quiet) { return }
    try {
        Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop
        [System.Windows.Forms.MessageBox]::Show($Text, "StarView Studio", "OK", $Icon) | Out-Null
    } catch {
        # Без WinForms сообщение показать нечем — подробности остаются в .run\.
    }
}

function Remove-PidFile {
    if (Test-Path -LiteralPath $pidFile) {
        Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
    }
}

function Test-Server {
    try {
        $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -ne 200) { return $false }
        return ($response.Content -match '"status"\s*:\s*"ok"')
    } catch {
        return $false
    }
}

function Get-RecordedProcess {
    if (-not (Test-Path -LiteralPath $pidFile)) { return $null }

    $raw = (Get-Content -LiteralPath $pidFile -Raw -ErrorAction SilentlyContinue) -as [string]
    if ([string]::IsNullOrWhiteSpace($raw)) { return $null }

    $parts = $raw.Trim() -split '\s+', 2
    $serverPid = 0
    if (-not [int]::TryParse($parts[0], [ref]$serverPid)) { return $null }

    $process = Get-Process -Id $serverPid -ErrorAction SilentlyContinue
    if ($null -eq $process) { return $null }

    # Защита от переиспользования PID: сверяем имя процесса и время старта.
    if ($process.ProcessName -notmatch '^(python|py)') { return $null }
    if ($parts.Count -gt 1 -and $parts[1].Trim().Length -gt 0) {
        try {
            if ($process.StartTime.ToString("o") -ne $parts[1].Trim()) { return $null }
        } catch {
            return $null
        }
    }
    return $process
}

function Stop-RecordedServer {
    $process = Get-RecordedProcess
    if ($null -eq $process) {
        Remove-PidFile
        return $false
    }

    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
    for ($i = 0; $i -lt 50; $i++) {
        if ($null -eq (Get-Process -Id $process.Id -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 100
    }
    Remove-PidFile
    return $true
}

function Find-Python {
    $candidates = @(
        @{ Name = "python.exe"; Prefix = @() },
        @{ Name = "py.exe"; Prefix = @("-3") }
    )
    foreach ($candidate in $candidates) {
        $command = Get-Command $candidate.Name -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($null -ne $command) {
            return @{ Path = $command.Source; Prefix = $candidate.Prefix }
        }
    }
    return $null
}

# ------------------------------- остановка -------------------------------

if ($Stop) {
    if (Stop-RecordedServer) {
        Show-Message "StarView Studio остановлен."
    } elseif (Test-Server) {
        Show-Message ("Сервер StarView Studio запущен не этим ярлыком, поэтому остановить его отсюда нельзя.`r`n`r`nВернитесь в терминал, где он запущен, и нажмите Ctrl+C.") "Warning"
    } else {
        Show-Message "StarView Studio не запущен."
    }
    exit 0
}

# --------------------------------- запуск ---------------------------------

# Сервер уже работает — просто открываем страницу.
if (Test-Server) {
    if (-not $NoBrowser) { Start-Process $url }
    exit 0
}

# Порт свободен, но PID-файл мог остаться от аварийно завершённого запуска.
Remove-PidFile

$python = Find-Python
if ($null -eq $python) {
    Show-Message ("Не найден Python (python.exe или py.exe).`r`n`r`nУстановите Python 3.12 с python.org и отметьте «Add python.exe to PATH».") "Error"
    exit 1
}

New-Item -ItemType Directory -Force -Path $runDir | Out-Null

$arguments = @($python.Prefix) + @(
    "-m", "uvicorn", "backend.main:app",
    "--host", "127.0.0.1", "--port", "$port"
)

try {
    $process = Start-Process -FilePath $python.Path -ArgumentList $arguments `
        -WorkingDirectory $root -WindowStyle Hidden `
        -RedirectStandardOutput $outLog -RedirectStandardError $errLog -PassThru
} catch {
    Show-Message ("Не удалось запустить Python: " + $_.Exception.Message) "Error"
    exit 1
}

try {
    Set-Content -LiteralPath $pidFile -Encoding ascii -Value ("{0} {1}" -f $process.Id, $process.StartTime.ToString("o"))
} catch {
    # Не критично: сервер поднимется, но остановить его ярлыком не получится.
}

$deadline = (Get-Date).AddSeconds($startupTimeoutSec)
$healthy = $false
while ((Get-Date) -lt $deadline) {
    if (Test-Server) { $healthy = $true; break }
    if ($process.HasExited) { break }
    Start-Sleep -Milliseconds 300
}

if ($healthy) {
    # Если наш процесс уже завершился, значит порт занял другой экземпляр сервера.
    if ($process.HasExited) { Remove-PidFile }
    if (-not $NoBrowser) { Start-Process $url }
    exit 0
}

if (-not $process.HasExited) {
    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
}
Remove-PidFile

$detail = ""
foreach ($logPath in @($errLog, $outLog)) {
    if (-not $detail -and (Test-Path -LiteralPath $logPath)) {
        $lines = Get-Content -LiteralPath $logPath -Tail 6 -ErrorAction SilentlyContinue
        if ($lines) { $detail = ($lines -join "`r`n") }
    }
}

$message = "Не удалось запустить StarView Studio."
$message += "`r`n`r`nПроверьте, что установлены зависимости: python -m pip install -r requirements.txt"
$message += "`r`nИ что порт $port не занят другой программой."
$message += "`r`n`r`nПодробности: $errLog"
if ($detail) { $message += "`r`n`r`n$detail" }

Show-Message $message "Error"
exit 1
