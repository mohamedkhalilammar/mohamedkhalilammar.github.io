---
id: "0xv01d-the-last-choir"
title: "The Last Choir"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "79 characters, 8 choices each, and a tree hiding in a short main."
flag: "0xV01D{QWJ33nW3WJtpWt3JWWt7QJQWJ3J3nnn37QJ3p3pnJQpJ777WnppJQ3W7nWJ7ppQpQnQnWJ37JpQ7tpt}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "reversing"
order: 4
tags:
  - "Reverse Engineering"
---

```challenge
title: The Last Choir
category: Reverse Engineering
author: 0x4sh

There are 79 seats. Each singer leaves an empty space that immediately closes up. A voice can change the cue for someone still waiting backstage. Recover the original seating order that the conductor accepts.
```

## Strings

`Accepted`, `Rejected`, `0xV01D{`, and not much else. No decoys, no hints. All the logic is in
`main`, and `main` is short, which looks like good news. It isn't.

## What it does

The flag is 79 characters, and only 8 are allowed: `J7pQ3nWt`. The program doesn't read them in
order. It picks a seat, takes the character, removes it and closes the gap. Where it picks next
depends on what it read before.

What it's building is a tree. Each character says if the node is a leaf or has two children. When a
node is finished, it looks up a value in a big table, and a 0 means you're wrong. The root has to
end on 19.

Brute force is 8^79, so no.

## The trick

A part of the tree doesn't care about everything that came before it. Its result only depends on
three things: its cue, its depth, and how many characters were already read. So solve each small
part once, save it, and reuse it.

That goes from 8^79 to 4550 cases:

```text
states 4550 root reachable: True
solutions: 1
0xV01D{QWJ33nW3WJtpWt3JWWt7QJQWJ3J3nnn37QJ3p3pnJQpJ777WnppJQ3W7nWJ7ppQpQnQnWJ37JpQ7tpt}
```

It runs in less than a second. I also asked if there was a dynamic way. There is, but in a real
debugger it would take days.
