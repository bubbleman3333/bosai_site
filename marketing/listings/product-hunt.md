# Product Hunt (English)

Product Hunt is English-speaking and global. Most of the tools have **Japanese-only UIs**, so lead with the products that work without reading Japanese, and say "Japanese UI" up front.

| Priority | Product | Why |
|---|---|---|
| 1 | **Komado** (tiny always-on-top Pomodoro timer) | Visual, language-light, broad audience (productivity) |
| 2 | **Hikidashi** (clipboard history + snippets) | Popular category; shortcut-driven so UI language matters less |
| 3 | **Fandom Critter Quiz** (English version of the fandom quiz) | Already in English: https://bubbleman3333.github.io/bosai_site/shindan/en/ |
| — | Tojiru / Chijimi (in-browser PDF / image tools) | Japanese UI only. Better on AlternativeTo than as a PH launch |

Tips
- Launch on a **Tuesday–Thursday at 00:01 PT** (= 17:01 JST the same day in winter). One product per launch; space launches at least a month apart.
- Prepare 3–5 gallery images (1270×760 recommended; `marketing/images/<app>-store-1280x800-*.png` work), a 40–60 s demo GIF or video if possible.
- Post the **maker comment** right after launch. Reply to every comment that day.
- Do **not** ask for upvotes or use vote groups (against PH rules). Ask people to "check it out and leave feedback".
- Mention clearly that the app is **unsigned** and the UI is **Japanese**.

---

## Komado

- **Name**: Komado
- **Tagline (≤60 chars)**: `A tiny round Pomodoro timer that floats in your corner`
- **Topics**: Productivity, Time Tracking, Mac, Windows, Linux
- **Links**: https://bubbleman3333.github.io/bosai_site/tools/desktop/ · https://github.com/bubbleman3333/bosai_site/releases
- **Pricing**: Free (Pro version planned)

**Description (≤260 chars)**
```
A small round always-on-top timer that sits in the corner of your screen. Click to start, drag anywhere, resize, fade it out. It quietly records time per task and project, with weekly charts. Data stays on your computer. Win/Mac/Linux, Japanese UI.
```

**Maker comment**
```
Hi Product Hunt 👋

Most timer apps want a whole window. I wanted something that stays out of the way, so Komado is a 90–300 px round "little window" that floats in a corner of the screen, always on top. Click it to start or pause, right-click for size and opacity.

While it runs, it records what you worked on, and the main window shows daily/weekly/monthly charts per project, so time tracking happens without extra effort. Break sounds (rain, cafe, white noise) are synthesized inside the app.

A few honest notes:
• The UI is Japanese for now. The timer itself is pretty self-explanatory, and I'd love to hear if an English UI would make it useful for you.
• The builds are not code-signed yet, so Windows/macOS will show a warning on first launch (instructions on the download page).
• Everything is stored locally. No account, no analytics.

Free to use; a Pro version (full history, unlimited projects, CSV export for invoicing) is planned. Feedback very welcome!
```

---

## Hikidashi

- **Name**: Hikidashi
- **Tagline**: `Clipboard history and smart snippets, one shortcut away`
- **Topics**: Productivity, Developer Tools, Mac, Windows, Linux

**Description**
```
Press Ctrl+Shift+V in any app to open your clipboard history (text and images) and snippets with variables like {date} and {counter}. Pick one, hit Enter, and it's pasted into the app you were using. History stays on your machine. Japanese UI.
```

**Maker comment**
```
Hi everyone!

Hikidashi ("drawer" in Japanese) is a small clipboard manager I built for everyday writing work.

• Ctrl+Shift+V (Cmd+Shift+V on Mac, configurable) opens it from any app
• Search your history, pin favorites, paste with Enter
• Snippets support variables — {date}, {counter} and more — so templates fill themselves in
• Convert full-width/half-width or case while pasting (handy for Japanese forms)

It runs on Windows, macOS and Linux (X11/Wayland). History is stored only on your computer; the app only talks to the network to verify a Pro license.

Caveats: Japanese UI for now, and builds aren't code-signed yet. Would love feedback on what's missing!
```

---

## Fandom Critter Quiz

- **Name**: Fandom Critter Quiz
- **Tagline**: `If your fandom style were an animal, which one would it be?`
- **Topics**: Fun, Web App, Quizzes
- **Link**: https://bubbleman3333.github.io/bosai_site/shindan/en/

**Description**
```
12 questions, about a minute, 12 critter types. Your fan style is a mix of four elements — going, cheering, digging, collecting — and the quiz turns that mix into an animal. Check compatibility with a friend and save your result card.
```

**Maker comment**
```
Hi PH! This started as a Japanese "oshi-katsu" (supporting your favorite idol/creator) personality quiz and now has an English version.

The scoring looks at how much of four "ingredients" your fan activities have — going to events, cheering out loud, digging into lore, and collecting merch — and maps the main + secondary ingredient to one of 12 critters. There's a type encyclopedia and a pair-compatibility page you can send to a friend.

No sign-up, no tracking by default. I'd love to know which critter you got!
```
