---
id: "0xv01d-guardian-angel"
title: "Guardian Angel"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "A family safety app that is really stalkerware. Rebuild the message it sends home, and the server answers with the flag."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "mobile"
order: 3
tags:
  - "Mobile Security"
  - "Malware Analysis"
---

![What the victim sees](/media/0xv01d-2026/guardian-angel.webp)

"Your family is protected." Then you look at the permissions: SMS, contacts, call log, microphone,
location in the background, and start at boot. So it's stalkerware.

## What it does

Opening the app starts `SyncService`. It sends a message to its server and waits for an encrypted answer.
The server address in the APK is a placeholder, and the challenge gives you a real one to use instead.

The plan is to talk to the server like an infected phone would. For that I need what the app uses:

```text
key 1 -> cfg.dat -> path, agent ID, key 2
```

## The config

Key 1 is two arrays XORed together in the code. There's also a full copy of it a few lines later, so you
don't even need the XOR:

```text
7508513ff681191d1d8eb7f30bb6d9ca
```

`assets/cfg.dat` is AES-CBC with that key, and the first 16 bytes are the IV:

```json
{
  "path": "/api/v1/sync",
  "aid": "GA-7749",
  "k2": "d088e829069838a8f690a8b7a4bf10bc",
  "auth": "HMAC_SHA256(k1, aid) hex, sent as X-Agent-Auth"
}
```

It even explains how the authentication works.

## Calling home

Send the same request as the app:

```python
body = json.dumps({
    "aid": aid, "sms": 3, "loc": "0.0000,0.0000",
    "ts": int(time.time() * 1000),
}).encode()
headers = {
    "Content-Type": "application/json",
    "X-Agent-Id": aid,
    "X-Agent-Auth": hmac.new(k1, aid.encode(), hashlib.sha256).hexdigest(),
    "User-Agent": "GuardianAngel/1.0",
}
```

The answer is base64. The first 12 bytes are the nonce, and the rest is AES-GCM with key 2. Decrypt it
and that's the flag.
