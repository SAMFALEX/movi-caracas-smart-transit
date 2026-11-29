param([Parameter(Mandatory=$true)][string]$ScratchpadRoot,[Parameter(Mandatory=$true)][string]$BaseApk,[Parameter(Mandatory=$true)][string]$KeyStore,[Parameter(Mandatory=$true)][string]$PythonExe,[Parameter(Mandatory=$true)][string]$OutputApk,[int]$VersionCode=8,[string]$VersionName="0.8-piloto")
$ErrorActionPreference='Stop'
$repo=Split-Path $PSScriptRoot -Parent
$build=Join-Path $PSScriptRoot ('build-'+$VersionCode)
New-Item -ItemType Directory -Force -Path $build | Out-Null
$tools=Join-Path $ScratchpadRoot 'tools2'
$bt=Join-Path $tools 'bt/android-14'
$java=Join-Path $tools 'jre/jdk-17.0.21+9-jre/bin/java.exe'
$template=$PSScriptRoot
Copy-Item -LiteralPath (Join-Path $template 'res') -Destination $build -Recurse -Force
$manifest=[IO.File]::ReadAllText((Join-Path $template 'AndroidManifest.xml'))
$manifest=($manifest -split '\r?\n' | Where-Object {$_ -notmatch 'android.permission.CAMERA|android.hardware.camera'}) -join "`n"
[IO.File]::WriteAllText((Join-Path $build 'AndroidManifest.xml'),$manifest)
& (Join-Path $bt 'aapt2.exe') compile --dir (Join-Path $build 'res') -o (Join-Path $build 'res.zip')
if($LASTEXITCODE -ne 0){throw 'aapt2 compile fallo'}
& (Join-Path $bt 'aapt2.exe') link -o (Join-Path $build 'resources.apk') -I (Join-Path $tools 'plat/android-34/android.jar') --manifest (Join-Path $build 'AndroidManifest.xml') --stable-ids (Join-Path $template 'stable-ids.txt') --version-code $VersionCode --version-name $VersionName --min-sdk-version 26 --target-sdk-version 34 (Join-Path $build 'res.zip')
if($LASTEXITCODE -ne 0){throw 'aapt2 link fallo'}
& $PythonExe -X utf8 (Join-Path $PSScriptRoot 'repackage.py') $BaseApk (Join-Path $build 'resources.apk') (Join-Path $repo 'dist') (Join-Path $build 'unsigned.apk')
if($LASTEXITCODE -ne 0){throw 'repackage fallo'}
& (Join-Path $bt 'zipalign.exe') -f -p 4 (Join-Path $build 'unsigned.apk') (Join-Path $build 'aligned.apk')
if($LASTEXITCODE -ne 0){throw 'zipalign fallo'}
if(!$env:MOVI_KEYSTORE_PASS){throw 'Define MOVI_KEYSTORE_PASS antes de firmar'}
& $java -jar (Join-Path $bt 'lib/apksigner.jar') sign --ks $KeyStore --ks-key-alias movidemo --ks-pass env:MOVI_KEYSTORE_PASS --key-pass env:MOVI_KEYSTORE_PASS --out $OutputApk (Join-Path $build 'aligned.apk')
if($LASTEXITCODE -ne 0){throw 'firma fallo'}
& $java -jar (Join-Path $bt 'lib/apksigner.jar') verify --verbose --print-certs $OutputApk
if($LASTEXITCODE -ne 0){throw 'verificacion firma fallo'}
& (Join-Path $bt 'zipalign.exe') -c -p 4 $OutputApk
if($LASTEXITCODE -ne 0){throw 'alineacion invalida'}
& (Join-Path $bt 'aapt2.exe') dump badging $OutputApk
if($LASTEXITCODE -ne 0){throw 'badging fallo'}
Get-Item -LiteralPath $OutputApk | Select-Object Name,Length
