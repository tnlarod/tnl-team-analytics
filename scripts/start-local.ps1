$port = if ($args.Count -gt 0) { $args[0] } else { "3000" }
$node = "C:\Users\arod1\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$next = (Resolve-Path "$PSScriptRoot\..\node_modules\next\dist\bin\next").Path
$root = (Resolve-Path "$PSScriptRoot\..").Path
$info = [System.Diagnostics.ProcessStartInfo]::new()
$info.FileName = $node
$info.Arguments = "`"$next`" start -p $port"
$info.WorkingDirectory = $root
$info.UseShellExecute = $true
$info.WindowStyle = [System.Diagnostics.ProcessWindowStyle]::Hidden
[System.Diagnostics.Process]::Start($info) | Out-Null
