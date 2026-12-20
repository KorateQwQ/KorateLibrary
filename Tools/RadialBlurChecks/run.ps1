$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$out = Join-Path $root '.vissandbox/radial-blur-checks/scheduler'
New-Item -ItemType Directory -Force $out | Out-Null

# 只替换游戏环境和 GPU 调用；请求、更新、模糊与水波的调度都取正式源码。
function Member($source, $signature) {
    $block = [regex]::Match($source, "(?ms)^    $signature[^\r\n]*\r?\n    \{.*?^    \}")
    if (!$block.Success) { throw "Cannot locate $signature" }
    $block.Value
}
$assets = Get-Content -Raw -Encoding utf8 "$root/Drawing/DrawHelper.Assets.cs"
$effects = Get-Content -Raw -Encoding utf8 "$root/Drawing/DrawHelper.Effects.cs"
$system = Get-Content -Raw -Encoding utf8 "$root/Drawing/DrawSystem.cs"
$members = @(
    Member $assets 'public enum DecayType'
    Member $assets 'public class RadialBlurInfo'
    Member $assets 'public class RadialWaveWarp'
    Member $effects 'public static void CreateRadialBlur\('
    Member $system 'public static RadialBlurInfo StrongestRadialBlur\('
    Member $system 'public override void PostUpdateProjectiles\('
    Member $system 'void RenderRadialBlurAndWaterWave\('
)
$probe = Get-Content -Raw -Encoding utf8 "$PSScriptRoot/Probe.cs.txt"
$probe.Replace('// MEMBERS', ($members -join "`n")) | Set-Content -Encoding utf8 "$out/Program.cs"
'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><OutputType>Exe</OutputType><ImplicitUsings>enable</ImplicitUsings></PropertyGroup></Project>' | Set-Content -Encoding utf8 "$out/Probe.csproj"
dotnet run --project "$out/Probe.csproj"
if ($LASTEXITCODE) { throw 'Radial blur checks failed.' }
