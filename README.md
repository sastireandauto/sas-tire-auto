# SAS Tire & Auto website

Static website for SAS Tire & Auto (Elkhart, IN). Plain HTML, CSS and JavaScript, hosted on GitHub Pages.

## Updating the website (shop owner)

1. Open `/admin.html` on the website (for example `https://<your-site>/admin.html`).
2. Sign in with a GitHub personal access token. The page explains how to create one:
   a fine-grained token limited to this repository, with **Contents: Read and write**.
3. Edit hours, specials, the announcement bar, services, prices and so on, then tap **Save & publish**.
   The live site updates about a minute later.

Everything editable lives in [`content.json`](content.json). You can also edit that file directly on GitHub.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The whole website on one page: hero, shortcut tiles, oil changes, tire finder, specials, services, quick quote, prices, about, hours & location |
| `services.html`, `tires.html`, `specials.html`, `pricing.html`, `about.html`, `location.html`, `quote.html` | Old page addresses. They now just forward to the matching section of the home page |
| `_src/` | Page source and shared header/footer. After changing layout, run `python _src/build.py` |
| `content.json` | All shop details: phone, hours, locations, specials, services, prices |
| `admin.html` | Owner editor that saves `content.json` to GitHub |
| `assets/css/styles.css` | Styles |
| `assets/js/main.js` | Renders `content.json`, open/closed badge, service tabs, Quick Quote |
| `assets/img/` | Shop photos |

## Page layout

Everything is on the home page. Right under the hero, shortcut tiles (Oil change, Shop tires, Brakes, Specials, Quick quote, Hours & directions) jump straight to each section, and a section bar under the header stays on screen while scrolling (swipeable on phones) and highlights where you are.

Tapping a service card, a special, or an oil change package fills in the Quick Quote form with that choice.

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
