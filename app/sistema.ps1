$ErrorActionPreference = 'SilentlyContinue'
$cpu = @(Get-Counter '\Processor(*)\% Processor Time' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty CounterSamples)
$cores = @($cpu | Where-Object { $_.InstanceName -ne '_total' } | ForEach-Object {
  [math]::Round([math]::Max(0,[math]::Min(100,$_.CookedValue)))
})
$cpuTotal = ($cpu | Where-Object { $_.InstanceName -eq '_total' } | Select-Object -First 1)
$cpuPct = if ($cpuTotal) { [math]::Round([math]::Max(0,[math]::Min(100,$cpuTotal.CookedValue))) } else { 0 }
$os = Get-CimInstance Win32_OperatingSystem
$memTotal = [double]$os.TotalVisibleMemorySize * 1KB
$memLibre = [double]$os.FreePhysicalMemory * 1KB
$swapTotal = [double]$os.TotalVirtualMemorySize * 1KB
$swapLibre = [double]$os.FreeVirtualMemory * 1KB
$temps = @()
$cpuTemp = $null
$gpuTemp = $null
Get-CimInstance -Namespace root/wmi -ClassName MSAcpi_ThermalZoneTemperature | ForEach-Object {
  if ($_.CurrentTemperature -gt 0) { $temps += [math]::Round(($_.CurrentTemperature / 10) - 273.15,1) }
}
# Si está instalado LibreHardwareMonitor u OpenHardwareMonitor, aprovechar sus sensores.
foreach ($ns in @('root/LibreHardwareMonitor','root/OpenHardwareMonitor')) {
  $sensors = @(Get-CimInstance -Namespace $ns -ClassName Sensor)
  foreach ($sensor in $sensors) {
    if ($sensor.SensorType -eq 'Temperature' -and $null -ne $sensor.Value) {
      if ($sensor.Name -match 'CPU Package|CPU Core|Tctl|CPU Die') { $cpuTemp = [math]::Max([double]$cpuTemp,[double]$sensor.Value) }
      if ($sensor.Name -match 'GPU Core|GPU Temperature|Hot Spot') { $gpuTemp = [math]::Max([double]$gpuTemp,[double]$sensor.Value) }
    }
  }
}
$gpuPct = $null
$gpuMem = $null
$gpuMemTotal = $null
$gpuNames = @()
$gpu = @(Get-CimInstance Win32_VideoController)
if ($gpu.Count) { $gpuNames = @($gpu | ForEach-Object { $_.Name } | Select-Object -Unique) }
$engines = @(Get-CimInstance -Namespace root/cimv2 -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine)
if ($engines.Count) {
  $vals = @($engines | Where-Object { $_.UtilizationPercentage -ge 0 } | ForEach-Object { [double]$_.UtilizationPercentage })
  if ($vals.Count) { $gpuPct = [math]::Round([math]::Min(100,(($vals | Measure-Object -Maximum).Maximum))) }
}
$gpuMemRows = @(Get-CimInstance -Namespace root/cimv2 -ClassName Win32_PerfFormattedData_GPUPerformanceCounters_GPUAdapterMemory)
if ($gpuMemRows.Count) {
  $gpuMem = [double](($gpuMemRows | Measure-Object -Property DedicatedUsage -Sum).Sum)
  $gpuMemTotal = [double](($gpuMemRows | Measure-Object -Property DedicatedLimit -Sum).Sum)
}
$disks = @(Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3' | ForEach-Object {
  if ($_.Size -gt 0) { [pscustomobject]@{ name=$_.DeviceID; label=$_.VolumeName; used=[double]($_.Size-$_.FreeSpace); total=[double]$_.Size; pct=[math]::Round(($_.Size-$_.FreeSpace)/$_.Size*100) } }
})
$procs = @(Get-Process | Sort-Object CPU -Descending | Select-Object -First 4 | ForEach-Object {
  [pscustomobject]@{ name=$_.ProcessName; cpu=if ($_.CPU) { [math]::Round($_.CPU,1) } else { 0 }; ram=[double]$_.WorkingSet64 }
})
$netRows = @(Get-Counter '\Network Interface(*)\Bytes Total/sec' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty CounterSamples)
$net = @($netRows | Where-Object { $_.InstanceName -notmatch 'Loopback|isatap|teredo' } | Sort-Object CookedValue -Descending | Select-Object -First 1)
$adapter = $null
if ($net.Count) { $adapter = $net[0].InstanceName }
$up = [int]([DateTimeOffset]::Now - $os.LastBootUpTime).TotalSeconds
$result = [pscustomobject]@{
  host=$env:COMPUTERNAME; os=$os.Caption; version=$os.Version; arch=$env:PROCESSOR_ARCHITECTURE
  uptime=$up; cpu=$cpuPct; cores=$cores; cpuName=((Get-CimInstance Win32_Processor | Select-Object -First 1).Name)
  memUsed=($memTotal-$memLibre); memTotal=$memTotal; swapUsed=($swapTotal-$swapLibre); swapTotal=$swapTotal
  temps=$temps; cpuTemp=$cpuTemp; gpuTemp=$gpuTemp; gpuNames=$gpuNames; gpu=$gpuPct; gpuMem=$gpuMem; gpuMemTotal=$gpuMemTotal
  disks=$disks; processes=$procs; networkName=$adapter; networkBps=if ($net.Count) { [double]$net[0].CookedValue } else { 0 }
}
$result | ConvertTo-Json -Depth 5 -Compress
