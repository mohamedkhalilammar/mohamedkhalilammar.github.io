---
id: "0xv01d-harbor-reader"
title: "Harbor Reader"
category: "CTF Writeups"
competition: "0xV01D CTF Qualifiers 2026"
competitionLogo: "/media/0xv01d-2026/logo.webp"
date: "2027-01-01"
summary: "A news reader that opens any link you send it, with a JavaScript bridge that hands out the flag."
flag: "0xVO1D{js_br1dg3_r34ds_y0ur_d4t4b4s3}"
series: "0xv01d-2026"
seriesRole: "challenge"
track: "mobile"
order: 2
tags:
  - "Mobile Security"
---

A news reader app. You get a list of articles, and tapping one opens it in a WebView.

## The way in

In the manifest, `ArticleActivity` is exported, so any app can open it, and so can `adb`. It takes a
`url` and loads it without checking anything:

```java
this.web.addJavascriptInterface(new HarborBridge(this), "Harbor");
...
String stringExtra = intent.getStringExtra("url");
```

The first line matters more. Every page opened there gets a `Harbor` object, and JavaScript can call the
app's Java code through it. One of its functions is `redeem(name, subscriber)`, which goes to the native
library and opens a "seal".

So I need two values. Both are in `ReaderStore`, where the app fills its database on the first start:

```java
put(sQLiteDatabase, "account", "subscriber_id", "HL-7731-CORAL");
contentValues.put("name", "reader-plus");
```

## Calling it

The `url` can be a `javascript:` link, so no need to host a page:

```text
javascript:document.write("<h2>"+Harbor.redeem("reader-plus","HL-7731-CORAL")+"</h2>")
```

My first try failed with this:

```text
/system/bin/sh: syntax error: unexpected '('
```

That's not the app. `adb shell` passes the command to a second shell on the phone, and that one eats the
quotes. Open `adb shell` first, then run it from inside with single quotes around the link:

```bash
am start -n com.harborlabs.reader/.ArticleActivity --es url 'javascript:...'
```

| | |
|:--:|:--:|
| ![The app](/media/0xv01d-2026/harbor-feed.webp) | ![The flag, in its own WebView](/media/0xv01d-2026/harbor-flag.webp) |
