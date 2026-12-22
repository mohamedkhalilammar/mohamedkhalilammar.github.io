---
id: "intigriti-1126-super-fast-server"
title: "Super Fast Server"
competition: "Intigriti November Challenge 2026"
competitionLogo: "/media/intigriti-logo.webp"
category: "CTF Writeups"
date: "2026-11-16"
summary: "A custom protocol runs RSA-signed code and checks the signature properly. It hashes from the code block and executes from the latest data block, so a second data block of the same length runs unsigned."
flag: "INTIGRITI{4c0532a9-f169-4a5d-ae02-a8b0671d2b07}"
tags:
  - "Web Security"
  - "Reverse Engineering"
  - "Cryptography"
---

## Recon

I started on the wrong host. The dashboard listed `challenge-1126.intigriti.io`, and every path
there returned the same page saying the challenge was not live yet. I read its JavaScript bundle
anyway and found a stock React placeholder with no challenge in it. The real one was at
`challenge-1126.challenges.intigriti.io`, the same host pattern Intigriti had used in October.

That host is a website for a product called Super Fast Server, served by the product itself. The
login form posts to `#` and the signup page says signups are closed. The changelog and the
documentation were more useful. Version 2.0.0 added this:

> Added a custom protocol, protected by a very good secret to allow execution of RSA-2048 signed code.

And the documentation explains that the server serves files from its working directory, followed
by a warning:

> DON'T Run the server binary in the PWD

A directory listing from the server showed `superfastserver` sitting next to `login.html`. So they
had done exactly that, and `GET /superfastserver` handed me the binary: 47,880 bytes of stripped
x86-64 ELF.

## The second service

The HTTP side has one interesting route. `POST /custom_protocol` opens a socket to
`127.0.0.1:5001`, sends the request body there unchanged and returns whatever comes back.

The service on that port wants a 106-byte secret first. It compares it with `memcmp` against a
constant in the binary, so the "very good secret" was already on my disk. After that it reads
frames:

```
'w' | length (4 bytes, little-endian) | tag (4 bytes) | body
```

Each body is appended to an 8 KB buffer, and the tag decides what the service remembers about it:

- `CODE` records the offset and length, and copies the body into memory that is then made executable.
- `DATA` records the offset and length.
- `SIGN` records the offset.
- `EXEC` checks the signature and calls the code.
- `HELP` returns a 1,112-byte example.

The example is a complete signed payload. Its `CODE` is a brainfuck interpreter, its `DATA` is a
brainfuck program, and its `SIGN` is a valid signature over the two.

The binary only contains the public modulus, so I could not sign anything myself. I had one valid
signature and needed it to cover a program its author never saw.

## Two offsets

This is the `EXEC` handler from the decompiler, with my names on the variables and the error
branches cut:

```c
sha256(buf + code_off, code_len + data_len, digest);
n = rsa_recover(&e, modulus, 0x800, buf + sig_off, recovered);

if (n == 0x20 && memcmp(recovered, digest, 0x20) == 0)
    code(buf + data_off, fs_base - 0x160, put_char);
```

The hash starts at `code_off` and covers `code_len + data_len` bytes. The call reads its program
from `data_off`. Those agree only if the data block sits directly after the code block, and nothing
enforces that. The one ordering check rejects a `data_off` smaller than `code_off`.

`data_off` and `data_len` come from the latest `DATA` frame, and the service accepts as many as
you send. With two of them, the buffer looks like this:

| Frame | Offset | Length |
|---|---|---|
| `CODE`, from the example | 0 | 396 |
| `DATA`, from the example | 396 | 424 |
| `DATA`, mine | 820 | 424 |
| `SIGN`, from the example | 1244 | 256 |

The hash still covers bytes 0 to 820, which is the original code and the original program, so the
original signature is valid. Execution starts at 820, in my program.

My block has to be exactly 424 bytes. `data_len` now describes my frame, and it also sets where the
hashed range ends. One byte more or less and the digest changes.

The same swap does not work on `CODE`. A new `CODE` frame moves the start of the hash and replaces
the executable copy together, so the bytes that run are the bytes that get hashed. I was limited to
whatever the signed interpreter could do.

## Finding the flag from brainfuck

The interpreter turned out to be enough. When a connection opens, before the secret is even
checked, the service reads `/the_real.flag` and copies it into thread-local storage at
`fs_base - 0x60`. The tape it gives the interpreter starts at `fs_base - 0x160`.

The difference is `0x100`, so the flag begins 256 cells along the tape, and nothing stops the
pointer from walking there. The program needs no loops:

```python
evil = b">" * 256 + b".>" * 84
```

That is 256 + 168 = 424 bytes, which matches the signed block. The file read is 81 bytes at most,
so 84 prints cover it.

## Checking it before sending

Everything up to the network could be tested on my machine. I raised the example signature to
65537 modulo the key in the binary and got PKCS#1 v1.5 padding followed by a bare SHA-256 digest,
without the usual algorithm identifier. It matched `sha256(code + data)`. Then I built the forged
buffer and hashed the range the server would hash:

```python
buf = code + data + evil + sig
signed_range = buf[0:len(code) + len(evil)]
assert hashlib.sha256(signed_range).digest() == hashlib.sha256(code + data).digest()
```

Two details still got in the way of a working request.

The lengths inside the `HELP` example include the 4-byte tag, while the parser on the wire counts
only the body. The example says 400, 428 and 260 where the parser wants 396, 424 and 256, so it
cannot be replayed as it is. I had to split it and frame each block again.

The second one was the transport. The HTTP server stops reading once it has the end of the headers.
Python's `http.client` sends headers and body separately, so the body never reached the inner
service, which sat waiting for its 106 bytes while my request hung. Sending everything in one write
fixed it, and `curl --data-binary` worked too.

## The solve

The whole body is 1,651 bytes:

```python
payload = (AUTH + frame(b"CODE", code) + frame(b"DATA", data)
           + frame(b"DATA", evil) + frame(b"SIGN", sig) + frame(b"EXEC", b""))
```

The response was five `ACK`s, one for the secret and one for each of the four blocks, and then the
flag printed one character at a time by a signed interpreter running my unsigned program.

## Fixing it

The RSA check did its job here. The bug is that `EXEC` works out the signed range from one set of
values and the program address from another. I would hash the two regions that are about to be
used, each with its length included in the signed message, and refuse a second `DATA` frame once one
has been accepted.

The flag also has no reason to be in memory that the interpreter's tape can reach. With a separate,
bounds-checked allocation for the tape, my program would have run and found nothing to print.
