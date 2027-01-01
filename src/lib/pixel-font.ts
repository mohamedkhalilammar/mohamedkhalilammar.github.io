import localFont from "next/font/local";

/** Geist Pixel (OFL, see src/app/fonts): titles on the blog board and in the CTF lists. Put `pixelFont.variable` on the page. */
export const pixelFont = localFont({ src: "../app/fonts/GeistPixel-Square.woff2", variable: "--f-pixel", display: "swap" });
