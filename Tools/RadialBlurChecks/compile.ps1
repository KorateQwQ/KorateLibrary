$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$stage = Join-Path $root '.vissandbox/radial-blur-checks/compiler'
New-Item -ItemType Directory -Force "$stage/Content" | Out-Null
Copy-Item -LiteralPath "$root/Effects/XNBCompiler.exe" -Destination $stage -Force
Get-ChildItem -LiteralPath "$root/Effects" -Filter '*.dll' | Copy-Item -Destination $stage -Force
Copy-Item -LiteralPath "$root/Effects/Content/RadialBlurMip.fx" -Destination "$stage/Content" -Force
$xnb = "$stage/Content/RadialBlurMip.xnb"
if (Test-Path -LiteralPath $xnb) { Remove-Item -LiteralPath $xnb }
if (Test-Path -LiteralPath "$stage/shader.cache") { Remove-Item -LiteralPath "$stage/shader.cache" }
$info = [Diagnostics.ProcessStartInfo]::new()
$info.FileName = "$stage/XNBCompiler.exe"
$info.WorkingDirectory = $stage
$info.UseShellExecute = $false
$info.CreateNoWindow = $true
$info.RedirectStandardInput = $true
$info.RedirectStandardOutput = $true
$info.RedirectStandardError = $true
$proc = [Diagnostics.Process]::Start($info)
$stdout = $proc.StandardOutput.ReadToEndAsync()
$stderr = $proc.StandardError.ReadToEndAsync()
if (!$proc.WaitForExit(30000)) { $proc.Kill(); throw 'XNB compiler timeout' }
$stdout.Result | Set-Content "$stage/stdout.log"
$stderr.Result | Set-Content "$stage/stderr.log"
# 编译器在写完文件后会执行 Console.ReadKey，重定向下会报错；必须有本轮新产物。
if (!(Test-Path -LiteralPath $xnb)) { Get-Content "$stage/logfile.txt" -Tail 10; throw 'No fresh RadialBlurMip.xnb' }
$proc.Dispose()
Copy-Item -LiteralPath $xnb -Destination "$root/Effects/Content" -Force
