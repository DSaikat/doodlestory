# Stop and remove the Doodle Tales container.
docker rm -f doodle-tales 2>$null | Out-Null
Write-Host "Doodle Tales stopped."
