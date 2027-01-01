---
id: "0xv01d-honklocker"
title: "HonkLocker"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "Ransomware written by a goose. The file key goes through a small VM and out over the network, so the capture has everything needed to get it back."
flag: "0xV01D{h0nk_h0nk_y0ur_s0urd0ugh_b3l0ngs_t0_th3_g33s3}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "malware"
order: 1
tags:
  - "Malware Analysis"
  - "Reverse Engineering"
---

This one took me and my teammate 3 hours. In my opinion it's one of the hardest challenges in this
CTF, and I still believe the number of solves is really sus. Anyways.

## Recon

We get `honk.exe`, a packet capture, and a folder of encrypted `.honk` files. The README says the
flag is the last step of a sourdough recipe, and that geese lie.

They do. `strings` gives an "analyst note" saying the sample is already solved, with a flag in it.
Bait.

VirusTotal gave a decent summary: ransomware, a ChaCha-like cipher, a custom `HONK` protocol and a
bytecode VM. So before touching any crypto, I wanted to know one thing: where does the key go?

## Following the key

IDA didn't find `main` by itself, it's at `0x140001000`. From there the path is short:

```text
BCryptGenRandom -> VM -> send_packet -> network
       |
       +-> file encryptor
```

16 random bytes. They encrypt the files, and a scrambled copy goes to the server.

I didn't get what the VM was doing there at first. It has nothing to do with the files. It only
scrambles the key before it's sent, so I have to undo it to use what's in the capture.

## The capture

The interesting traffic is on port 4665:

```bash
tshark -r pond_traffic.pcap -Y "tcp.port==4665 && tcp.len>0" \
  -T fields -e tcp.payload | tr -d ':\n' > stream.hex
```

Four messages, each starting with `HONK`:

| Type | Size | Content |
|---|---|---|
| 1 | 8 | nonce |
| 2 | 561 | the VM's bytecode |
| 3 | 16 | the scrambled key |
| 4 | 73 | a text message |

They're encrypted with a modified RC4: 72 is added in the key setup and the first 768 bytes are
thrown away. The RC4 key is a constant from the binary, plus the nonce, plus the message type.

Message 4 is the one to test on, because it should be readable:

```text
[Mother Goose] Good goose. Egg received. Take the bread. Trust no farmer.
```

RC4 done.

## The goose brain

The VM takes the 16 bytes and runs 12 rounds of XOR, table lookup, rotate and shuffle. Every step
can be undone, and it does the same operations whatever the input is. So I ran it once to record
the XOR and rotation values, then applied everything backwards on message 3:

```text
inverse self-test: 50/50 ok
target : f367fe4cf2d0d27d57e99eb828f58a8a
input  : 8e56330b57a59947416eb403429b9141
```

That's the original key.

## Unlocking the files

The file cipher is ChaCha with a few changes:

| | ChaCha20 | HonkLocker |
|---|---|---|
| Constant | `expand 32-byte k` | `HONKhonkHONKhonk` |
| Rounds | 20 | 14 |
| Rotations | 16, 12, 8, 7 | 16, 11, 8, 5 |

It wants 32 bytes, so the malware uses the 16-byte key followed by the same key reversed and
inverted. With that, all four files open.

One of them has another flag, from Gary the goose. Also bait.

## Camera 3

The recipe's final step is still sealed, with an 8-character word this time:

> Gary stole it and keeps waving it at camera 3.
> Pause the tape and there is nothing there. He only exists when he moves.

`cctv_cam3.gif` looks like pure noise on any single frame. But the letters and the background move
in different directions, so I compared each frame to the next one and coloured the pixels by
direction:

![The word, visible only through motion](/media/0xv01d-2026/motion.webp)

`W7XKM4HP`. The recipe tells you what to do with it: run scrypt on the word with the salt it gives you,
then XOR the result with the sealed hex.

```text
0xV01D{h0nk_h0nk_y0ur_s0urd0ugh_b3l0ngs_t0_th3_g33s3}
```

## gg

The malware tasks here are a really good concept. They actually help people get familiar with
analyzing binaries and executables, so gg to the author.

What I liked most about this CTF is that the tasks felt like they were written by humans, not AI.
That made them solvable by humans too, even if we used chatbots on some of them, which the rules
allowed.
