# scripts/daily-deploy.ps1
# Automated Once-Per-24-Hours Auto-Deploy & IndexNow Script for Shree Beauty Studio
param (
    [string]$ProjectPath = (Split-Path -Parent $PSScriptRoot),
    [double]$MinHoursBetweenDeploys = 24,
    [switch]$Force
)

$ErrorActionPreference = "Continue"

# Ensure Node.js and MinGit are available in PATH under Windows Task Scheduler
$extraPaths = @(
    "C:\Program Files\nodejs",
    (Join-Path $env:LOCALAPPDATA "Programs\MinGit\cmd"),
    "C:\Users\shree\AppData\Local\Programs\MinGit\cmd"
) | Where-Object { $_ -and (Test-Path $_) }

foreach ($p in $extraPaths) {
    if ($env:PATH -notlike "*$p*") {
        $env:PATH = "$p;$env:PATH"
    }
}

$LogFile   = Join-Path $ProjectPath "daily-deploy.log"
$StateFile = Join-Path $ProjectPath "daily-deploy-last.log"
$LockFile  = Join-Path $ProjectPath "daily-deploy-lock.log"

function Write-Log([string]$msg) {
    $line = "[$((Get-Date).ToString('yyyy-MM-dd HH:mm:ss'))] $msg"
    Write-Output $line
    Add-Content -Path $LogFile -Value $line -Encoding UTF8
}

function Trim-LogIfLarge {
    if (Test-Path $LogFile) {
        $item = Get-Item $LogFile
        if ($item.Length -gt 1048576) {
            $tail = Get-Content $LogFile -Tail 400
            Set-Content -Path $LogFile -Value $tail -Encoding UTF8
        }
    }
}

if (-not (Test-Path $ProjectPath)) {
    Write-Error "Project path not found: $ProjectPath"
    exit 1
}

Set-Location $ProjectPath
Trim-LogIfLarge

# 0. Prevent overlapping runs via lock file (stale after 45 min)
if (Test-Path $LockFile) {
    $lockItem = Get-Item $LockFile
    $lockAgeMin = ((Get-Date) - $lockItem.LastWriteTime).TotalMinutes
    if ($lockAgeMin -lt 45) {
        exit 0
    }
    Remove-Item $LockFile -Force -ErrorAction SilentlyContinue
}

# 1. Strict 24-hour cooldown check (ONLY 1 TIME PER 24 HRS unless -Force)
if (-not $Force -and (Test-Path $StateFile)) {
    $rawStamp = (Get-Content $StateFile -Raw -ErrorAction SilentlyContinue)
    if ($rawStamp) {
        $rawStamp = ($rawStamp -replace "^\uFEFF", "").Trim()
        $parsedDate = [datetime]::MinValue
        if ([datetime]::TryParse($rawStamp, [ref]$parsedDate)) {
            $hoursSince = ((Get-Date) - $parsedDate).TotalHours
            if ($hoursSince -lt $MinHoursBetweenDeploys) {
                # Already deployed within the last 24 hours; exit quietly
                exit 0
            }
        }
    }
}

[System.IO.File]::WriteAllText($LockFile, (Get-Date).ToString('o'), (New-Object System.Text.UTF8Encoding($false)))

try {
    Write-Log "========== Starting 24-Hour Auto-Deploy =========="
    Write-Log "Repo: $ProjectPath"

    # 2. Read VERCEL_TOKEN or VERCEL_DEPLOY_HOOK_URL from .env.local or environment
    $Token = ""
    $DeployHookUrl = ""
    $EnvLocalPath = Join-Path $ProjectPath ".env.local"

    if (Test-Path $EnvLocalPath) {
        foreach ($line in (Get-Content $EnvLocalPath)) {
            if ($line -match '^\s*VERCEL_TOKEN\s*=\s*(.+?)\s*$') {
                $Token = $matches[1].Trim('"', "'")
            }
            elseif ($line -match '^\s*VERCEL_DEPLOY_HOOK_URL\s*=\s*(.+?)\s*$') {
                $DeployHookUrl = $matches[1].Trim('"', "'")
            }
        }
    }

    if (-not $Token -and $env:VERCEL_TOKEN) {
        $Token = $env:VERCEL_TOKEN.Trim('"', "'")
    }
    if (-not $DeployHookUrl -and $env:VERCEL_DEPLOY_HOOK_URL) {
        $DeployHookUrl = $env:VERCEL_DEPLOY_HOOK_URL.Trim('"', "'")
    }

    # Check if CLI has cached interactive login session when no token/hook is present
    $hasCliLogin = $false
    if (-not $Token -and -not $DeployHookUrl) {
        $who = & npx.cmd --yes vercel whoami 2>&1 | Out-String
        if ($LASTEXITCODE -eq 0 -and $who -notmatch "Logged out|not logged in") {
            $hasCliLogin = $true
        }
    }

    if (-not $Token -and -not $DeployHookUrl -and -not $hasCliLogin) {
        Write-Log "WAITING FOR ACCESS: VERCEL_TOKEN not found in .env.local (and Vercel CLI is logged out). Skipping deploy until VERCEL_TOKEN is added."
        exit 1
    }

    # 3. Verify internet / GitHub reachability
    $remoteCheck = git ls-remote origin HEAD 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        Write-Log "Network / GitHub unreachable right now. Will retry automatically on next check. Detail: $($remoteCheck.Trim())"
        exit 1
    }

    # 4. If uncommitted local changes exist, run tsc (+ build if port 3000 is idle), then commit
    $dirty = git status --porcelain
    if ($dirty) {
        Write-Log "Detected local changes. Running TypeScript check ('npx tsc --noEmit')..."
        $tscOut = & npx.cmd tsc --noEmit 2>&1 | Out-String
        if ($LASTEXITCODE -ne 0) {
            Write-Log "ERROR: TypeScript check failed. Aborting auto-commit & deploy:`n$tscOut"
            exit 1
        }
        Write-Log "TypeScript check passed."

        $devServerRunning = $false
        try {
            $portConn = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
            if ($portConn) { $devServerRunning = $true }
        } catch {}

        if (-not $devServerRunning) {
            Write-Log "Port 3000 is idle. Running full production build ('npm run build') before commit..."
            $buildOut = & npm.cmd run build 2>&1 | Out-String
            if ($LASTEXITCODE -ne 0) {
                Write-Log "ERROR: Production build failed. Aborting auto-commit & deploy:`n$buildOut"
                exit 1
            }
            Write-Log "Local production build passed."
        } else {
            Write-Log "Port 3000 dev server is active; skipping local '.next' overwrite (Vercel remote build will verify full build)."
        }

        Write-Log "Staging and committing verified local changes..."
        git add -A 2>&1 | Out-Null
        $commitMsg = "chore(auto-deploy): automated 24h sync ($((Get-Date).ToString('yyyy-MM-dd HH:mm')))"
        $commitOut = git commit -m $commitMsg 2>&1 | Out-String
        Write-Log $commitOut.Trim()
        if ($LASTEXITCODE -ne 0) {
            Write-Log "ERROR: git commit failed."
            exit 1
        }
    } else {
        Write-Log "Working tree is clean."
    }

    # 5. Pull remote changes cleanly with rebase
    Write-Log "Syncing with origin/main (git pull --rebase)..."
    $pullOut = git pull --rebase origin main 2>&1 | Out-String
    Write-Log $pullOut.Trim()
    if ($LASTEXITCODE -ne 0) {
        Write-Log "ERROR: git pull --rebase failed. Running git rebase --abort to keep repo clean."
        git rebase --abort 2>&1 | Out-Null
        exit 1
    }

    # 6. Push if local main is ahead of origin/main
    $aheadCount = (git rev-list --count origin/main..HEAD 2>$null)
    if ([int]$aheadCount -gt 0) {
        Write-Log "Pushing $aheadCount commit(s) to GitHub origin/main..."
        $pushOut = git push origin main 2>&1 | Out-String
        Write-Log $pushOut.Trim()
        if ($LASTEXITCODE -ne 0) {
            Write-Log "ERROR: git push failed."
            exit 1
        }
    }

    # 7. Deploy to Vercel Production (shreebeauty.studio)
    $deployOk = $false
    if ($Token) {
        Write-Log "Deploying to Vercel Production via VERCEL_TOKEN..."
        $deployOut = & npx.cmd --yes vercel --token $Token --prod --yes 2>&1 | Out-String
        Write-Log $deployOut.Trim()
        if ($LASTEXITCODE -eq 0) { $deployOk = $true }
    } elseif ($hasCliLogin) {
        Write-Log "Deploying to Vercel Production via saved Vercel CLI login..."
        $deployOut = & npx.cmd --yes vercel --prod --yes 2>&1 | Out-String
        Write-Log $deployOut.Trim()
        if ($LASTEXITCODE -eq 0) { $deployOk = $true }
    } elseif ($DeployHookUrl) {
        Write-Log "Triggering Vercel Deploy Hook..."
        $hookRes = Invoke-RestMethod -Uri $DeployHookUrl -Method Post
        Write-Log "Deploy Hook Triggered: $($hookRes | ConvertTo-Json -Compress)"
        $deployOk = $true
    }

    if (-not $deployOk) {
        Write-Log "ERROR: Vercel deploy failed. Will NOT mark 24h completion stamp."
        exit 1
    }

    # 8. Mark 24-hour completion timestamp immediately after deploy succeeds (BOM-free UTF-8)
    [System.IO.File]::WriteAllText($StateFile, (Get-Date).ToString('o'), (New-Object System.Text.UTF8Encoding($false)))
    Write-Log "Recorded 24-hour completion timestamp in daily-deploy-last.log."

    # 9. Best-effort IndexNow ping
    Write-Log "Pinging IndexNow network..."
    try {
        $res = Invoke-RestMethod -Uri "https://shreebeauty.studio/api/seo/indexnow" -Method Get -TimeoutSec 20
        Write-Log "IndexNow Response: Success=$($res.success) Status=$($res.status) Submitted=$($res.submittedUrlsCount)"
    } catch {
        Write-Log "IndexNow ping warning (non-fatal): $_"
    }

    Write-Log "========== 24-Hour Auto-Deploy Finished Successfully =========="
}
finally {
    Remove-Item $LockFile -Force -ErrorAction SilentlyContinue
}
