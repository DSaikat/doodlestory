# Build the Docker image and start Doodle Tales on http://localhost:$port (PORT defaults to 8000).
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

docker build -t doodle-tales .
docker rm -f doodle-tales 2>$null | Out-Null
$port = if ($env:PORT) { $env:PORT } else { "8000" }
$envArgs = @()
if (Test-Path .env) { $envArgs = @("--env-file", ".env") }
docker run -d --name doodle-tales -p "${port}:${port}" -e "PORT=$port" @envArgs doodle-tales | Out-Null

for ($i = 0; $i -lt 30; $i++) {
    try {
        Invoke-RestMethod "http://localhost:$port/api/health" | Out-Null
        Write-Host "Doodle Tales is running at http://localhost:$port"
        exit 0
    } catch {
        Start-Sleep -Seconds 1
    }
}
Write-Error "Doodle Tales did not become healthy."
docker logs doodle-tales
exit 1
