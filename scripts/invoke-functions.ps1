param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('resolve-photo-link', 'search-photos-by-tag', 'link-health-check')]
  [string]$FunctionName,

  [string]$Payload = '{}',
  [string]$SupabaseUrl = 'http://127.0.0.1:54321',
  [string]$AnonKey = '',
  [string]$AccessToken = '',
  [string]$CronKey = ''
)

$headers = @{
  'Content-Type' = 'application/json'
}

if ($FunctionName -eq 'link-health-check') {
  if ([string]::IsNullOrWhiteSpace($CronKey)) {
    throw 'CronKey is required for link-health-check.'
  }
  $headers['x-cron-key'] = $CronKey
} else {
  if ([string]::IsNullOrWhiteSpace($AnonKey)) {
    throw 'AnonKey is required for user-context functions.'
  }
  if ([string]::IsNullOrWhiteSpace($AccessToken)) {
    throw 'AccessToken is required for user-context functions.'
  }
  $headers['apikey'] = $AnonKey
  $headers['Authorization'] = "Bearer $AccessToken"
}

$uri = "$SupabaseUrl/functions/v1/$FunctionName"

Write-Host "Invoking $FunctionName at $uri"
$response = Invoke-RestMethod -Method Post -Uri $uri -Headers $headers -Body $Payload
$response | ConvertTo-Json -Depth 20
