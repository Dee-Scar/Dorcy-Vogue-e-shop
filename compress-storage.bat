@echo off
echo ========================================
echo   Supabase Storage Compression Tool
echo ========================================
echo.

:menu
echo What would you like to do?
echo.
echo 1. Check current storage usage (Report)
echo 2. Test compression (Dry run - no changes)
echo 3. Apply compression (COMPRESS IMAGES!)
echo 4. Exit
echo.

set /p choice="Enter your choice (1-4): "

if "%choice%"=="1" goto report
if "%choice%"=="2" goto dryrun
if "%choice%"=="3" goto apply
if "%choice%"=="4" goto end

echo Invalid choice. Please try again.
echo.
goto menu

:report
echo.
echo Checking storage usage...
echo.
node scripts\compress-all-storage.mjs --report
echo.
pause
goto menu

:dryrun
echo.
echo Running dry run (no changes will be made)...
echo.
node scripts\compress-all-storage.mjs
echo.
pause
goto menu

:apply
echo.
echo ========================================
echo   WARNING: This will compress images!
echo ========================================
echo.
echo Originals will be backed up to:
echo %cd%\..\DV-eWeb-storage-backup
echo.
set /p confirm="Are you sure? (yes/no): "

if /i "%confirm%"=="yes" (
    echo.
    echo Compressing images...
    echo.
    node scripts\compress-all-storage.mjs --apply
    echo.
    echo Done!
    pause
) else (
    echo.
    echo Compression cancelled.
    echo.
    pause
)
goto menu

:end
echo.
echo Goodbye!
pause
