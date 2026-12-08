---
trigger: always_on
description: Play a single 50%-volume pip when all requested tasks (including background agents) are finished.
---

# Notify When Done

When **every** requested task is finished (including all background agents/workflows), and just before the final report, run this command once (plays a single 1000 Hz pip at 50% volume):

```powershell
powershell -NoProfile -Command '$sr=22050;$n=[int]($sr*0.18);$ms=New-Object IO.MemoryStream;$bw=New-Object IO.BinaryWriter($ms);$bw.Write([byte[]](82,73,70,70));$bw.Write([int](36+$n*2));$bw.Write([byte[]](87,65,86,69,102,109,116,32));$bw.Write([int]16);$bw.Write([int16]1);$bw.Write([int16]1);$bw.Write([int]$sr);$bw.Write([int]($sr*2));$bw.Write([int16]2);$bw.Write([int16]16);$bw.Write([byte[]](100,97,116,97));$bw.Write([int]($n*2));for($i=0;$i-lt$n;$i++){$e=[Math]::Min(1,[Math]::Min($i,$n-$i)/110);$bw.Write([int16]([Math]::Sin(6.2831853*1000*$i/$sr)*16383*$e))};$ms.Position=0;$p=New-Object Media.SoundPlayer($ms);$p.PlaySync();$p.Dispose();$bw.Dispose();$ms.Dispose()'
```

- One run per completed batch of work, not after each sub-task or agent.
- Do not beep when blocked, waiting for the user's decision, or when work is only partly done.
- A failed beep must not block the final report; just mention it.
