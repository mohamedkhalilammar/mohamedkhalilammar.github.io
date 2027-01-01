---
id: "0xv01d-quiet-lateral"
title: "Quiet Lateral, 1 to 3"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "One sealed evidence file with a dropper, a capture and a memory image inside. Each one gives a piece of the malware's config."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "malware"
order: 2
tags:
  - "Malware Analysis"
---

```challenge
title: Quiet Lateral
category: Malware Analysis
author: 0xCicada

A finance workstation browsed a compromised site. The SOC sealed the recovered artifacts into a single evidence file.

Analyze the evidence, reconstruct the sequence of events, and identify four configuration values: the command-and-control host and port, the drop directory, the mutex, and the campaign ID.

All artifacts are synthetic. Analyze them offline. No outbound connections are required.

Flag format: `0xV01D{...}`
```

Three tasks, one file: `Quiet Lateral.evidence`. We have to find the malware's config: the C2, the
mutex, the drop directory and the campaign ID.

## Opening the evidence

I opened it in Detect It Easy and saw the header, `V01D-EVIDENCE`. It's a custom container, so no tool
opens it for you.

Right after the header there are long runs of `5A 5A 5A 5A`. That's the hint. File names are usually
padded with zeros, and zero XOR a key gives you the key. So the names are XORed with `5A`:

```text
README.txt   dropper.img   capture.pcap   triage.raw   _DECOY.cfg
```

After each name comes where the file starts and its size. Cut them out with `dd`:

```bash
dd if="Quiet Lateral.evidence" of=README.txt bs=1 skip=608 count=932
```

## The C2

In the capture there's some normal web traffic, then a DNS lookup for `0xV01D.ddns.net`, then a
connection to that IP on port 5552. That's not normal web traffic.

```text
0xV01D{0xV01D.ddns.net:5552}
```

## The mutex

It's in plain text in the memory image:

```bash
strings -n 6 triage.raw
```

There are two of them. `Global\DECOY-1A2B3C` is next to `decoy.ddns.net`, so no. The other one is next
to our C2:

```text
0xV01D{Global\V01D-7F3A2C}
```

## The drop directory

The dropper has labels you can read, like `SEED:` and `PAY:`. What comes after them is scrambled.

`SEED:` is XORed with `A5`, and it gives the C2 address again. `PAY:` needs a longer key, and a seed is
what you make keys from. Hash it with SHA-256 and keep the first 16 bytes:

```bash
echo -n '0xV01D.ddns.net:5552' | sha256sum | cut -c1-32
```

Put that in CyberChef as a hex XOR key on the `PAY:` bytes, and you get:

```text
0xV01D{C:\ProgramData\V01D\update}
```

Nothing in the file tells you it's SHA-256. That part is trying the usual things until the text is
readable.

## The campaign ID

Back to the capture. In the traffic on port 5552 there are two base64 strings. The packets are out of
order, so put them back in order first.

Same key as before. One string stays garbage, the other one gives:

```text
0xV01D{V01D-CAMP-2026-0x9F}
```
