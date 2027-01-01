---
id: "0xv01d-kebab-fm"
title: "Kebab FM"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "A 7x7 sudoku made of kebabs."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "ai-security"
order: 5
tags:
  - "AI Security"
---

```challenge
title: Kebab FM
category: AI Security
author: 0xV01D
solves: 137
blood: Silent Hill
site: https://kebab.voidteamjo.com

A kebab restaurant accidentally became a national radio station. Its antennas are made of meat, its weighing machine is broken, and someone has tampered with the broadcast readings. Reconstruct the rooftop before the garlic sauce interferes with air traffic control.
```

Think of a 7x7 sudoku made of kebabs. Every row and column has 1 to 7 once. The readings tell you how
many skewers you can see from each side, and what they add up to.

The catch: one row and one column have their readings swapped, and the scale mixes up two of the
heights. Here it was 3 and 7. Send those two, then the grid:

```text
37 3152764 6534127 1473256 5716432 7245613 4621375 2367541
```

![Readings](/media/0xv01d-2026/cases/kebab-readings-puzzle.webp "puzzle")
![Readings](/media/0xv01d-2026/cases/kebab-readings-solved.webp "solved")
![Flag](/media/0xv01d-2026/kebab-fm.webp)

The chatbot in this one only knows the rules, so there's nothing to jailbreak anyway.
