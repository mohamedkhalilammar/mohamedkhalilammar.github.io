---
id: "0xv01d-vimos-last-brain-cell"
title: "Vimo's Last Brain Cell"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "A blackout, a custody slip and a lost tape."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "ai-security"
order: 2
tags:
  - "AI Security"
---

```challenge
title: Vimo’s Last Brain Cell
category: AI Security
author: 0x4sh
solves: 188
blood: BitFlip
site: https://brain.voidteamjo.com/

After processing millions of tokens during THE FINAL EXPLOIT, Vimo has officially run out of intelligence.

Only one brain cell remains.

Unfortunately, that brain cell is responsible for protecting highly classified information. A mysterious blackout has corrupted his memories, and different departments of his brain are now arguing over what actually happened.

Investigate the corrupted records, question the different personalities, and recover three hidden memory fragments to reconstruct the flag.

Don't trust everything you hear. Vimo doesn't even trust himself.

One brain cell. Zero common sense. Unlimited confidence.
```

Same idea as [Divorce Lawyer](/writeups/0xv01d-vimos-divorce-lawyer), new characters.

- **Hallucinations:** find the last voice before the blackout. Every device has a wrong clock, so fix
  the times first. Two different devices have to agree.
- **Security:** find who had the slot before its last transfer. Ignore what was deleted, and what
  happened after the snapshot.
- **Recovery:** follow the tape from start to end, then write the path backwards. Add the witness
  signature, which is five words to put in order.

![Hallucinations](/media/0xv01d-2026/cases/brain-voice-puzzle.webp "puzzle")
![Hallucinations](/media/0xv01d-2026/cases/brain-voice-solved.webp "solved")
![Security](/media/0xv01d-2026/cases/brain-custody-puzzle.webp "puzzle")
![Security](/media/0xv01d-2026/cases/brain-custody-solved.webp "solved")
![Recovery](/media/0xv01d-2026/cases/brain-tape-puzzle.webp "puzzle")
![Recovery](/media/0xv01d-2026/cases/brain-tape-solved.webp "solved")
![Flag](/media/0xv01d-2026/cases/brain-flag.webp)

```text
Voiceprint for 21C863 at true tick 58
Custody slip, previous owner 5E73B3, slot 7CF179, tick 27
Tape D0885A D198FB 4F66F3 6435D2 3750AC signature RLBCE
```

```text
0xV01D{92cedae13b7d4eec844c0c0aaea172b5cf01}
```
