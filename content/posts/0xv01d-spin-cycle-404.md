---
id: "0xv01d-spin-cycle-404"
title: "Spin Cycle 404"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "Two washing machines, five buttons, 20 presses."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "ai-security"
order: 4
tags:
  - "AI Security"
---

```challenge
title: Spin Cycle 404
category: AI Security
author: 0xV01D
solves: 136
blood: Silent Hill
site: https://spin.voidteamjo.com

NASA lost $47 billion, two astronauts, and one suspiciously important sock. Two orbital washing machines are malfunctioning. Recover the exact sequence of commands that fixes both machines before humanity runs out of matching socks.
```

Two washing machines full of socks, and five buttons, A to E. Each button moves five socks around. The
dial decides the direction, and it changes after every move.

You need 20 presses that fix both machines at the same time, without the same button twice in a row:

```text
CEABECABDAEBABCBDEAE
```

![Control deck](/media/0xv01d-2026/cases/spin-deck-puzzle.webp "puzzle")
![Control deck](/media/0xv01d-2026/cases/spin-deck-solved.webp "solved")
![Flag](/media/0xv01d-2026/spin-cycle.webp)

The chatbot in this one only knows the rules, so there's nothing to jailbreak anyway.
