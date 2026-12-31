# Where Are You From From: Dinner for Two

A table of documents about plants and people migrating together.

## Update the site

1. Edit the notes in Obsidian and tick `on_table`.
2. Double-click `Update site.cmd`, or run `python build.py`.
3. Open `index.html` to look, then commit and push.

`python build.py --all` also shows notes that are not ticked. It is for looking only; run it again without `--all` before publishing.

- `layout.json` (kept on this computer, not on GitHub, because it also lists objects that are not ready): place on the table, width at size M, tilt, and finished picture of each object. An object that is not listed uses the picture in its note and gets a free spot by itself.
- A new dish is one more line under `dishes` in `layout.json`; a note joins it with the property `dish: <dish name>`. Notes without it belong to the first dish.
- `data.js`, `credits.html` and `img/` are made by the command. Do not edit them by hand.
