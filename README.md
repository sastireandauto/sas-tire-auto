# SAS Tire & Auto website

Static website for SAS Tire & Auto (Elkhart, IN). Plain HTML, CSS and JavaScript, hosted on GitHub Pages.

## Updating the website (shop owner)

Use the **SAS Site Editor** desktop app (a Windows .exe, kept outside this repository).
It asks for the editor password, then lets you edit specials, oil changes, hours, services,
prices and more, preview the changes, and publish them. It confirms when the live site shows them.

Everything editable lives in [`content.json`](content.json). `editor-key.json` holds the editor's
GitHub key, locked with the editor password. Don't edit it by hand.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Home page: hero, tire finder, shortcut tiles, oil changes, specials |
| `services.html`, `quote.html`, `pricing.html`, `about.html`, `location.html` | Their own pages, linked from the section bar |
| `tires.html`, `specials.html` | Old addresses that forward to that section of the home page |
| `_src/` | Page source and shared header/footer. After changing layout, run `python _src/build.py` |
| `content.json` | All shop details: phone, hours, locations, specials, services, prices |
| `assets/css/styles.css` | Styles |
| `assets/js/main.js` | Renders `content.json`, open/closed badge, service tabs, Quick Quote |
| `assets/img/` | Shop photos |

## Page layout

The home page keeps the essentials: hero, the tire finder (first thing under the hero), shortcut tiles, oil changes and specials. Services, Quick Quote, Prices, About and Hours & Location are their own pages. A section bar under the header (swipeable on phones) links to everything and highlights where you are.

Tapping a service card, a special, or an oil change package opens the Quick Quote with that choice filled in.

## Oil changes

Packages, prices and badges (like `$10 OFF`) live in `oilChange` in `content.json` (the **Oil changes** tab in the editor). Untick `enabled` to hide the section.

## Quick Quote form

By default, the Quick Quote builds a summary that customers can call in, text, or copy.
To also show an **Email it** button, fill in `business.email`.
To receive requests by email automatically, create a free form at a service such as Formspree and paste its endpoint URL into `quote.formEndpoint`.

## Tire finder

The Tire Finder section loads the shop's TireConnect widget using `tireFinder.apiKey`. Turn it off with `tireFinder.enabled`. If TireConnect can't load, visitors see a call button and the `fallbackUrl` link.

## Hours and "Open now"

The open/closed badge is calculated from `hours` in Eastern Time (Elkhart). Use times like `8:00 AM` and `5:30 PM`, or tick **Closed all day**.

## Preview locally

```
python -m http.server 8000
```

Then open http://localhost:8000.
