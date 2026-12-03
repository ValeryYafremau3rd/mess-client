param([switch]$CheckTools, [switch]$Release)

$ErrorActionPreference = 'Stop'
$clientRoot = Split-Path -Parent $PSScriptRoot
$buildDrive = $null

try {
    $jdkCandidates = @(
        (Join-Path $env:ProgramFiles 'Java\jdk-17'),
        $env:JAVA_HOME
    )
    $jdkPath = $jdkCandidates | Where-Object {
        $_ -and (Test-Path -LiteralPath (Join-Path $_ 'bin\javac.exe'))
    } | Select-Object -First 1
    if (-not $jdkPath) { throw 'Install JDK 17 or set JAVA_HOME to its installation folder.' }

    $sdkCandidates = @(
        $env:ANDROID_HOME,
        $env:ANDROID_SDK_ROOT,
        (Join-Path $env:LOCALAPPDATA 'Android\Sdk')
    )
    $sdkPath = $sdkCandidates | Where-Object {
        $_ -and (Test-Path -LiteralPath (Join-Path $_ 'platform-tools\adb.exe'))
    } | Select-Object -First 1
    if (-not $sdkPath) { throw 'Install the Android SDK and platform-tools, or set ANDROID_HOME.' }
    foreach ($folder in @('platforms', 'build-tools')) {
        if (-not (Test-Path -LiteralPath (Join-Path $sdkPath $folder))) {
            throw "Android SDK is missing $folder. Install it using Android Studio's SDK Manager."
        }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $clientRoot 'node_modules\expo\package.json'))) {
        throw 'Run npm install in mess-client first.'
    }

    # These changes apply only to this build process and its children.
    $env:JAVA_HOME = $jdkPath
    $env:ANDROID_HOME = $sdkPath
    $env:ANDROID_SDK_ROOT = $sdkPath
    $env:Path = "$jdkPath\bin;$sdkPath\platform-tools;$env:Path"
    Write-Host "Java: $jdkPath"
    Write-Host "Android SDK: $sdkPath"
    if ($CheckTools) {
        Write-Host 'Build tools found.'
        exit 0
    }

    # A temporary drive alias also shortens absolute native build directories.
    $driveLetters = if ($Release) { @('Y', 'Z', 'X', 'W', 'V', 'U', 'T') } else { @('Z', 'Y', 'X', 'W', 'V', 'U', 'T') }
    foreach ($letter in $driveLetters) {
        if (-not (Get-PSDrive -Name $letter -ErrorAction SilentlyContinue)) {
            & subst.exe "${letter}:" $clientRoot
            if ($LASTEXITCODE -eq 0) { $buildDrive = "${letter}:"; break }
        }
    }
    if (-not $buildDrive) { throw 'No free drive letter from T: to Z: is available for the native build.' }
    $env:MESS_APK_CMAKE_DIR = "$buildDrive/.cxx-apk"

    Push-Location $clientRoot
    try {
        & npm.cmd run android:prebuild
        if ($LASTEXITCODE -ne 0) { throw 'Android prebuild failed.' }
        # Keep generated CMake object paths within Windows native-tool limits.
        $gradlePath = Join-Path $clientRoot 'android\app\build.gradle'
        $gradleText = [System.IO.File]::ReadAllText($gradlePath)
        if (-not ($gradleText.Contains('// mess-apk-short-paths'))) {
            $shortPaths = @'

// mess-apk-short-paths
android {
    externalNativeBuild {
        cmake { buildStagingDirectory file(System.getenv("MESS_APK_CMAKE_DIR") ?: "../../.cxx-apk") }
    }
    defaultConfig {
        externalNativeBuild {
            cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=240" }
        }
    }
}
'@
            [System.IO.File]::AppendAllText($gradlePath, $shortPaths)
        }
        Push-Location (Join-Path $clientRoot 'android')
        try {
            if ($Release) {
                # Load the production profile for Gradle and its Expo bundling process.
                $env:EXPO_NO_DOTENV = '1'
                & node --env-file=../.env.production -e "const {spawnSync}=require('node:child_process'); const r=spawnSync('cmd.exe',['/d','/c','gradlew.bat :app:assembleRelease --console=plain'],{stdio:'inherit',cwd:process.cwd(),env:process.env}); process.exit(r.status ?? 1)"
            } else {
                & .\gradlew.bat :app:assembleDebug --console=plain
            }
            if ($LASTEXITCODE -ne 0) { throw 'Gradle APK build failed.' }
        } finally { Pop-Location }
    } finally { Pop-Location }

    $variant = if ($Release) { 'release' } else { 'debug' }
    $apkPath = Join-Path $clientRoot "android\app\build\outputs\apk\$variant\app-$variant.apk"
    if (-not (Test-Path -LiteralPath $apkPath)) { throw 'Build finished without the expected APK.' }
    if ($Release) {
        $releasePath = Join-Path $clientRoot 'app-release.apk'
        Move-Item -LiteralPath $apkPath -Destination $releasePath -Force
        $apkPath = $releasePath
    }
    Write-Host "APK created: $apkPath"
    if (-not $Release) { Write-Host 'This debug APK requires Metro: npx expo start --dev-client --lan' }
} catch {
    Write-Host "APK build failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    if ($buildDrive) { & subst.exe $buildDrive /D }
}
