# Windows: runs the agent as a scheduled task from the start of the machine, before anybody logs in.
#
# Put these into $dir, change the two addresses, then run this script once in an administrator PowerShell:
#   switchyard-agent.exe   from the release (switchyard-agent-windows-amd64.exe)
#   agent.token            this machine's token
#   groups.yaml            what the machine offers, see groups.yaml next to this script
#
# The agent then writes there:
#   status\status.json     the status for runner-route while the server is down; let a web server serve the folder
#   agent.log              its log, also when a wrong setting stops it
#
# runscaler may run in Docker Desktop, with its port published as 127.0.0.1:8080:8080. The agent may
# not: in a container it sees the power and the load of a virtual machine, not of this one.
$ErrorActionPreference = 'Stop'
$dir = "$env:ProgramData\switchyard-agent"
$settings = @{
  SWITCHYARD_URL              = 'https://switchyard-agents.example.com'
  SWITCHYARD_RUNSCALER_URL    = 'http://127.0.0.1:8080/healthz'
  SWITCHYARD_AGENT_TOKEN_FILE = "$dir\agent.token"
  SWITCHYARD_GROUPS           = "$dir\groups.yaml"
  SWITCHYARD_STATUS_FILE      = "$dir\status\status.json"
  SWITCHYARD_LOG_FILE         = "$dir\agent.log"
}

'switchyard-agent.exe', 'agent.token', 'groups.yaml' | ForEach-Object { Get-Item "$dir\$_" | Out-Null } # stops if one is missing
New-Item -ItemType Directory -Force "$dir\status" | Out-Null

# Only administrators and the system change anything here, as the system runs it; users may read.
# Only administrators and the system read the token. By SID: group names are localized.
icacls $dir /inheritance:r /grant '*S-1-5-32-544:(OI)(CI)F' '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-545:(OI)(CI)RX' | Out-Null
icacls "$dir\agent.token" /inheritance:r /grant '*S-1-5-32-544:F' '*S-1-5-18:R' | Out-Null

$settings.GetEnumerator() | ForEach-Object { [Environment]::SetEnvironmentVariable($_.Key, $_.Value, 'Machine') }

# The defaults would stop the task on battery and after three days, and give it less processor time
# than the jobs whose load it measures (priority 7; 5 is normal).
$options = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -Priority 5 `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName 'switchyard-agent' -Force -Settings $options `
  -Action (New-ScheduledTaskAction -Execute "$dir\switchyard-agent.exe") `
  -Trigger (New-ScheduledTaskTrigger -AtStartup) `
  -Principal (New-ScheduledTaskPrincipal -UserId 'S-1-5-18' -LogonType ServiceAccount) | Out-Null
Stop-ScheduledTask -TaskName 'switchyard-agent' # one that ran before keeps its old settings
Start-ScheduledTask -TaskName 'switchyard-agent'
