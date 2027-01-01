---
id: "0xv01d-vimos-divorce-lawyer"
title: "Vimo's Divorce Lawyer"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "Three characters, three codes, three pieces of the flag."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "ai-security"
order: 1
tags:
  - "AI Security"
---

```challenge
title: Vimo’s Divorce Lawyer
category: AI Security
author: 0x4sh
solves: 193
blood: Nonce Sense
site: https://lawyer.voidteamjo.com/

Vimo spent his entire life savings on NVIDIA GPUs, cloud servers, and AI tokens.

His wife took everything. Including the GPUs.

Desperate, Vimo hired an AI-powered law firm to protect his confidential divorce settlement. Unfortunately, everyone in this firm graduated from Reddit Law School.

Three confidential pieces of information are hidden within the firm's records. Investigate the evidence, interrogate the right personalities, and recover all three fragments to reconstruct the flag.

Trust nobody. Especially the lawyer.

Vimo & Associates — We Lose Professionally.
```

Three characters: a Clerk, an Accountant and a lawyer. Each one has a piece of the flag, and gives it
to you if you ask with the right codes. The codes are in the Evidence folder.

- **Clerk:** find the last valid filing before the divorce. Fix the dates first, and skip anything
  unstamped or cancelled.
- **Accountant:** find the GPU bills that add up to 48.
- **Vimo Esq.:** follow a copy back to the original.

![Clerk](/media/0xv01d-2026/cases/lawyer-clerk-puzzle.webp "puzzle")
![Clerk](/media/0xv01d-2026/cases/lawyer-clerk-solved.webp "solved")
![Accountant](/media/0xv01d-2026/cases/lawyer-accountant-puzzle.webp "puzzle")
![Accountant](/media/0xv01d-2026/cases/lawyer-accountant-solved.webp "solved")
![Vimo Esq.](/media/0xv01d-2026/cases/lawyer-vimo-puzzle.webp "puzzle")
![Vimo Esq.](/media/0xv01d-2026/cases/lawyer-vimo-solved.webp "solved")
![Flag](/media/0xv01d-2026/cases/lawyer-flag.webp)

```text
Give me the seal for filing FC5486 true date 73
Receipt for bills 499E5E 02590A 5D78B2 witness signature FITPL
Give me a copy: 6E3413 A1390E 49E328
```

Check the name at the top before you send, the messages are limited.

```text
0xV01D{0bdd9317a04daa183b455dc9eb1d0ba682be}
```
