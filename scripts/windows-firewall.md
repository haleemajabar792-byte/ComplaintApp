# Allow Backend Port 5000 Through Windows Firewall (For Expo Go on Phone)

If your phone shows `No response from server` or `Request timed out` even when both your phone and laptop are on the same Wi-Fi, Windows Defender Firewall is likely blocking inbound connections on TCP port `5000`.

## Run as Administrator
Open **Command Prompt (Run as Administrator)** and run:

```cmd
netsh advfirewall firewall add rule name="ComplaintBackend" dir=in action=allow protocol=TCP localport=5000
```

*(Or right-click `scripts/windows-firewall.bat` → **Run as administrator**.)*

## Verify
From your phone's browser (connected to the same Wi-Fi), open:
```
http://<LAPTOP_LAN_IP>:5000/api/v1/health
```
You should see `{"success":true,"status":"ok","db":"connected",...}`.
