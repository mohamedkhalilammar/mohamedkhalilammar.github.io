---
id: "0xv01d-voidbreaker"
title: "VOIDBREAKER"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "A brick breaker with a brick that takes two billion hits. The flag behind it is encrypted with a key that's in the exe."
flag: "0xV01D{c0r3_br34ch_n0_c0d3_t00_d33p}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "reversing"
order: 2
tags:
  - "Reverse Engineering"
---

A brick breaker game. One of the bricks is the VOID core, and the flag is behind it.

## Strings

No flag this time, but `strings` pretty much tells you the story:

```text
TAMPER DETECTED  --  CORE RESEALED
VOID CORE BREACHED
nice hack. the vault decrypts:
```

My first question was: if I just keep playing, will it eventually show the flag? No. The core has
2,147,483,647 HP and each hit takes 1. So you're supposed to cheat.

The easy cheat is to edit the HP in memory. The game expects that: it keeps the HP twice, XORed with
two different constants, and if the two don't match you get the tamper message.

## Following the win screen

In IDA, go to `VOID CORE BREACHED`. Right after it the game prints a buffer, `byte_14000B980`. That
function only draws it, so press `X` on the buffer to see who fills it.

That leads to the main game loop, and to a decryption loop with the constant `0x9E3779B9`. That's
XTEA. The key and the encrypted bytes are both in the exe, and nothing from the game is used. So no
need to play, or even to cheat. Decrypt it outside:

```text
0xV01D{c0r3_br34ch_n0_c0d3_t00_d33p}
```

One small trap: the first 4 encrypted bytes aren't with the others, they're written directly in the
code.
