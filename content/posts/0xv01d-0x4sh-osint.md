---
id: "0xv01d-0x4sh-osint"
title: "0x4sh, Parts I to V"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "Three artists, three songs, and a phone call to a guy I never met, 10 minutes before the end."
series: "0xv01d-2026"
seriesRole: "challenge"
track: "osint"
order: 1
tags:
  - "OSINT"
---

Five tasks about one person: 0x4sh, the author.

## Part I

```challenge
title: 0x4sh — Part I
category: Cloud & OSINT
author: 0x4sh
solves: 139
blood: Silent Hill

Everyone has a soundtrack.

Who are my three favorite artists?

Flag format: `0xV01D{artist1_artist2_artist3}`
```

I looked him up on Instagram, and his bio has his three favorite artists. One of them is Samara, who
is from my country, which I found funny. Easy.

## Part II

```challenge
title: 0x4sh — Part II
category: Cloud & OSINT
author: 0x4sh
solves: 136
blood: elite

Ra machi l'khatri kan'verifier les failles

Flag format: `0xV01D{song_name}`
```

I already knew this one, it's "Zéros" by ElGrandeToto. I listen to a lot of those songs.

Flag: `0xV01D{zeros}`

## Part III

```challenge
title: 0x4sh — Part III
category: Cloud & OSINT
author: 0x4sh
solves: 134
blood: elite

Mi son svegliato e non c'eri

Flag format: `0xV01D{song_name}`
```

I typed the lyrics in TikTok and the audio was the first result.

## Part IV

```challenge
title: 0x4sh — Part IV
category: Cloud & OSINT
author: 0x4sh
solves: 61
blood: APT212

Ana 9albi fikom ay ay

Flag format: `0xV01D{song_name}`
```

This one hurt. I was pretty sure it was Samara: the lyric felt Tunisian and it sounded familiar. But
I couldn't name the song.

I called the whole team to think with me. Nothing, for hours. We just kept listening to Samara's
songs until my teammate found the match.

I really wonder how other teams, or their AI agents, found it in minutes. Fascinating.

## Part V

```challenge
title: 0x4sh — Part V
category: Cloud & OSINT
author: 0x4sh
solves: 35
blood: RedX

What was my ex-girlfriend's first name?

Flag format: `0xV01D{name}`

Social engineering is only permitted through Instagram with the challenge author. No third-party contact, spam, or account attacks.
```

The best part of the whole CTF for me.

I did everything. I scrolled through his reposts, his following list, his stories. Nothing.

After hours it hit me: maybe I should just text him and ask him directly.

So I texted him at 10am. He was asleep. I double texted three hours later. Still nothing.

The scoreboard was tight and I needed the points bad. At 14:50, 10 minutes before the end of the
CTF, I decided to audio call him on Instagram. I had never talked to the guy before.

He hung up, and texted me his ex's name.

![The call, and the answer](/media/0xv01d-2026/part-5-call.webp)

I submitted it at 14:57, three minutes before the end. WOW.

I've never done this much OSINT in my life.

Flag: `0xV01D{toulin}`
