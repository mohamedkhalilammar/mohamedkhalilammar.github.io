---
id: "cybermaze-red-dead-dot"
title: "Red Dead Dot"
competition: "CyberMaze v6"
category: "CTF Writeups"
date: "2026-11-28"
summary: "A .NET binary protected with ConfuserEx that ILSpy refuses to open. Two protections are applied, de4dot removes both, and underneath is an XTEA routine that decrypts the flag just to compare it with your input."
flag: "CM{d3_0bfusc4t10n_l3ft_n0_tr4c3}"
tags:
  - "Reverse Engineering"
  - ".NET"
  - "Cryptography"
---

## Recon

Red Dead Dot was a reverse engineering challenge at CyberMaze v6, which MOJO-JOJO finished in
third place. The file is `RedDeadDot.exe`, 8,704 bytes, and `file` identifies it straight away:

```
PE32 executable for MS Windows 4.00 (console), Intel i386 Mono/.Net assembly, 3 sections
```

A .NET assembly normally decompiles back to something close to its source, so the first thing to
try is a decompiler. Before that, `strings` already names the obstacle:

```
ConfusedByAttribute
ConfuserEx v1.0.0-38-g7889971
```

ConfuserEx is an open source protector for .NET. It can encrypt method bodies, flatten control
flow and hide constants, and an author chooses which of those to turn on.

I came back to this binary after the event to work out exactly what the protection does. The
metadata comparison and the Python solver below are from that second pass.

## The empty file

The output we have from decompiling the original with ILSpy is a file of zero bytes. ILSpy won't
load the assembly at all:

```
System.BadImageFormatException: Illegal tables in compressed metadata stream.
```

The type and method definitions of a .NET assembly live in a set of numbered metadata tables. I
parsed the table header of the protected file and of a cleaned copy, and compared the row counts.
Two tables exist only in the protected one:

| Table | Protected | Cleaned |
|---|---|---|
| `0x1E` ENCLog | 10 rows | absent |
| `0x1F` ENCMap | 8 rows | absent |

Both belong to Edit and Continue, the debugger feature for changing code while it runs. They have no
place in the compressed metadata stream of a finished program. ILSpy's reader is strict and gives
up when it sees them. dnSpy uses a more tolerant library, dnlib, and opens the same file.

The other protection is renaming. The names are made of invisible Unicode characters, zero-width
joiners and text direction marks. One of them starts like this:

```
\u202c\u200d\u202d\u206b\u202d\u200e\u206c\u200c\u206a\u206d
```

Every name looks blank or identical on screen, which makes the code miserable to follow even in a
tool that opens it.

Those two are all there is. The method bodies are not encrypted, the control flow is intact and the
constants are in the clear.

## Cleaning it

de4dot recognises this version of ConfuserEx and handles both problems. It writes the metadata out
again without the extra tables and gives every symbol a plain name:

```bash
de4dot RedDeadDot.exe -o clean.exe
```

ILSpy opens the result. The names are still meaningless, `Class0.smethod_1` and so on, but you can
tell them apart and search for them. The whole program fits in two classes.

## Reading Main

With the platform check and the prompts removed, `Main` is this:

```csharp
string s = Console.ReadLine() ?? string.Empty;
Class1 @class = new Class1(smethod_1());
byte[] byte_ = @class.method_1(byte_1);
if (smethod_0(Encoding.UTF8.GetBytes(s), byte_))
{
    Console.WriteLine("Access granted.");
}
```

`smethod_1` builds a key, `method_1` transforms the 32 bytes stored in `byte_1`, and `smethod_0`
compares two arrays. The input goes into the comparison untouched. Whatever `method_1` returns is
therefore the flag.

The comparison is written carefully. It ORs together the XOR of every byte pair and checks the total
at the end, so it takes the same time wherever the first wrong byte is. That closes a timing attack
on a program that has already decrypted the answer into the variable next to it.

## The key

```csharp
array[i] = (byte)(byte_0[i] ^ (byte)(1776201065 >>> 8 * (i & 3)));
```

1776201065 is `0x69DEAD69`. Its four bytes, lowest first, are XORed over the 13 bytes of `byte_0`
in a loop, and the result is `R3dD3adD0tK3y`.

The cipher needs 16 bytes of key. The constructor of `Class1` packs four big-endian words and wraps
the index with `% byte_0.Length`, so the fourth word uses the last character and then starts over:

```
R3dD  3adD  0tK3  yR3d
```

## The cipher

```csharp
uint num = 3337565984u;
for (int i = 0; i < 32; i++)
{
    uint_3 -= (((uint_2 << 4) ^ (uint_2 >> 5)) + uint_2) ^ (num + uint_1[(num >> 11) & 3]);
    num -= 2654435769u;
    uint_2 -= (((uint_3 << 4) ^ (uint_3 >> 5)) + uint_3) ^ (num + uint_1[num & 3]);
}
```

The constants look arbitrary because the decompiler prints them in decimal. In hex, 2654435769 is
`0x9E3779B9`, the delta used by the TEA family of ciphers. 3337565984 is `0xC6EF3720`, which is that
delta times 32, cut to 32 bits.

The key indexing says which member of the family it is. XTEA picks its key words with `sum & 3` and
`(sum >> 11) & 3`, and both are here. The sum starts at its final value and counts down, and the
halves are subtracted, so this is the decryption direction. The program holds a ciphertext and the
key to it.

## The solve

The static route is to port that loop to Python. Two things need care. Python integers do not
overflow, so every step has to be masked to 32 bits, and the blocks are read as big-endian words:

```python
def dec(v0, v1):
    s = (D * 32) & M
    for _ in range(32):
        v1 = (v1 - ((((v0 << 4) ^ (v0 >> 5)) + v0) ^ (s + k[(s >> 11) & 3]))) & M
        s = (s - D) & M
        v0 = (v0 - ((((v1 << 4) ^ (v1 >> 5)) + v1) ^ (s + k[s & 3]))) & M
    return v0, v1
```

Four blocks of eight bytes go in, and the 32-character flag comes out.

The dynamic route skips the cryptography. The decrypted flag is the second argument of
`smethod_0`, so a breakpoint there in dnSpy, with anything typed at the prompt, leaves it sitting in
the locals window.

## What would have made it harder

Turning on more of ConfuserEx would slow the reading down, but the breakpoint would still work,
because the program decrypts the flag before comparing it.

I would encrypt the input and compare that with the stored ciphertext. The flag would then never
appear in memory unless the player typed it. The key would still be in the binary, so the challenge
would stay solvable, but you would have to recognise XTEA and write the inverse yourself.
