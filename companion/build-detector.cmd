@echo off
setlocal
cd /d "%~dp0.."
for /f "usebackq tokens=*" %%i in (`"%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "VSROOT=%%i"
if not defined VSROOT exit /b 1
call "%VSROOT%\VC\Auxiliary\Build\vcvars64.bat" || exit /b 1
cl /nologo /W4 /O2 /MT /guard:cf /std:c++17 /Fo"%TEMP%\MeCurrentlyDetector.obj" /Fe:windows\MeCurrentlyDetector.exe companion\foreground.cpp user32.lib shell32.lib /link /DYNAMICBASE /NXCOMPAT
exit /b %errorlevel%
