@echo off
echo Adding Windows Firewall inbound rule for InstiSolve Backend (TCP Port 5000)...
netsh advfirewall firewall add rule name="ComplaintBackend" dir=in action=allow protocol=TCP localport=5000
if %errorlevel% neq 0 (
  echo.
  echo FAILED: Right-click this file and choose "Run as administrator".
  pause
  exit /b 1
)
echo.
echo SUCCESS: Inbound TCP port 5000 is now allowed for Expo Go on LAN.
pause
