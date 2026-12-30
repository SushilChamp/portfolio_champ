# How to edit this site

| I want to change | Open |
|---|---|
| Any text or link | `index.html` |
| Colours (dark and light), font, sizes | top of `css/style.css` |
| Where form messages go | top of `js/main.js` |
| The words typed at the top | `data-words="..."` in `index.html`, separated by `|` |
| The shoulder model | top of `js/shoulder-model.js` |
| The spine models | top of `js/spine-model.js` |
| The moving mesh behind the page | top of `js/mesh-background.js` |
| Pictures | `images/` |

## Before you publish
1. In `index.html`, search for `class="todo"`. Each match is yellow on the page. Type your text and delete the `<span class="todo">` and `</span>` around it.
2. Turn on the contact form: enter your email at https://web3forms.com, copy the key they send you, and paste it into `WEB3FORMS_KEY = ''` at the top of `js/main.js`. Send yourself a test message.
3. Upload the whole folder to your host, keeping the folder names.

## Common edits
- **After you present a conference abstract:** change `data-status="upcoming"` to `data-status="presented"`. The label and counts update. Also update the number in the About section.
- **Add a conference, paper, job or project:** copy an existing block in `index.html`, paste it below, and change the text.
- **Use your own photo:** put it in `images/`, then change `src` (file name) and `alt` (what it shows) on that project. About 1200 px wide is enough.
- **Project pop-up text:** it is inside `<template>` under each project.
- **Start in light mode:** change `|| 'dark'` to `|| 'light'` near the top of `index.html`.

Font: Archivo, licence in `fonts/OFL.txt`. Icons: Font Awesome Free, CC BY 4.0.
