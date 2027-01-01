---
id: "0xv01d-idk-the-name"
title: "IDK THE NAME BUT TRY"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "24 flags in strings, all fake. The real one is scrambled in main."
flag: "0xV01D{chess_staticboard_checkmate}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "reversing"
order: 1
tags:
  - "Reverse Engineering"
---

Yes, that's the real name of the challenge.

## Strings

First thing, as always:

```bash
strings "IDK THE NAME BUT TRY.exe" | grep 0xV01D
```

```text
0xV01D{Chess_KnightRider_Decoy_Flag}
0xV01D{Chess_CastleLong_NotTheKey}
0xV01D{Chess_EnPassant_BaitFlag}
0xV01D{Chess_Sicilian_Trap}
...
```

24 flags. Half of them literally say decoy or bait in the name. But I was in a rush at that time, so
I kept trying the flags instead of reversing the logic. Don't do that. The program even has a
message ready for people like me:

```text
Decoy gate signature recognised. Live session still required.
```

## The real key

So, back to the logic. Another string in there is `Access granted. The board is yours.` Follow it in
IDA and you land in `main`, at `0x140003420`. What you type gets compared to one buffer, and that
buffer is built at the start of `main` from 32 scrambled bytes. That's why `strings` can't see it.

The loop looks ugly because the compiler vectorized it, but it's only this:

```text
key[i] = enc[i] ^ 0xA7 ^ (29*i + 0x13)
```

Then it adds `te}` at the end. So:

```python
d = open("IDK THE NAME BUT TRY.exe", "rb").read()
enc = d[0x4380:0x4380+32]
print(bytes(c ^ 0xA7 ^ ((29*i + 0x13) & 255) for i, c in enumerate(enc)) + b"te}")
```

```text
0xV01D{chess_staticboard_checkmate}
```

There's more code in there, a hash and a small VM, but the result never changes the check. Skip it.
