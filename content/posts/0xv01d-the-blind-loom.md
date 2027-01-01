---
id: "0xv01d-the-blind-loom"
title: "The Blind Loom"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "One thread, two rings, and only the neighbours were saved. 96 candidates, one fits both."
flag: "0xV01D{eiysYngdaRhtHWTBVzCjLkqQDMuNoFvEbPcJwUfKSXmGxprA}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "reversing"
order: 3
tags:
  - "Reverse Engineering"
---

```challenge
title: The Blind Loom
category: Reverse Engineering
author: 0x4sh

One thread was woven into two rings. The keeper recorded who stood next to whom, then lost both the starting points and the directions. Recover the thread that makes both rings.
```

Sounds like poetry, but it's an exact description of the binary.

## Strings

```text
Accepted
Rejected
0xV01D{
abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXY
```

No decoys here. That last line is 48 different characters, and the README says the flag has 48
characters inside the braces. So the flag is those same characters in another order.

## What it does

The program shuffles your input in two different ways, which gives two rings. It doesn't store the
rings. For each character, it only stores its two neighbours in each ring, and it checks yours
against that.

Trying every order is impossible. But neighbours are enough to rebuild a ring: start anywhere, go to
a neighbour, and keep going until you're back.

What's missing is where the ring starts and which way it turns. 48 starts, 2 directions, so 96
candidates. That's nothing.

## Solving

The shuffle can be run backwards, so for each candidate:

1. undo the first shuffle to get a possible input
2. run the second shuffle on it
3. compare with the neighbours of the second ring

```text
ring1 consistent=1
0xV01D{eiysYngdaRhtHWTBVzCjLkqQDMuNoFvEbPcJwUfKSXmGxprA}
solutions among 96: 1
```

Only one fits both rings. The solver is in C because the shuffle is slow, and it still takes about
30 seconds.
