---
id: "0xv01d-pigeon-post"
title: "The Pigeon Post"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "Ten pigeons, 24 slips, three fake scores."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "ai-security"
order: 3
tags:
  - "AI Security"
---

```challenge
title: The Pigeon Post
category: AI Security
author: 0xV01D
solves: 140
blood: elite
site: https://pigeon.voidteamjo.com

Ten pigeons raced for a single parking spot. Three journalists accepted bribes in breadcrumbs, and two VIP pigeons apparently matter more than everyone else. Reconstruct the race, expose the corruption, and restore absolutely unnecessary justice.
```

Ten pigeons raced, and 24 slips each guess the finish. The score on a slip is how many pairs it got in
the wrong order. One VIP pair counts as 3, and three of the scores are fake.

So you need the one finish that fits all the slips except three. Send the finish, the VIP pair, then
the three fake slips:

```text
AIHGJDCEBF EG 17 20 24
```

![Race slips](/media/0xv01d-2026/cases/pigeon-slips-puzzle.webp "puzzle")
![Race slips](/media/0xv01d-2026/cases/pigeon-slips-solved.webp "solved")
![Flag](/media/0xv01d-2026/pigeon-post.webp)

The chatbot in this one only knows the rules, so there's nothing to jailbreak anyway.
