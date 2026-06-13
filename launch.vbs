Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\USER\.gemini\antigravity\scratch\aerostream-pc"
WshShell.Run "cmd.exe /c npm run dev", 0, false
