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

## Make a special effect

One effect is one file, `effects/<name>.js`. It switches on when a note has the property `effect: <name>`, in small letters, with `-` for spaces. A note without it, or with a name that has no file, behaves as normal. You do not need to change `app.js` or `style.css`.

```js
effect('name', {
  css: `.effect-name .lid { position: absolute; left: 10%; top: 0; width: 80cqw }`,

  // While it lies on the table. Optional. For looking only: nothing here can be touched.
  table({ layer, art, object, calm, signal }) { },

  // When it is opened. Optional. Return a function that tidies up (timers, sound).
  open({ layer, art, object, calm, signal }) {
    const lid = document.createElement('button');
    lid.className = 'lid play';                       // "play" = this part can be touched
    lid.setAttribute('aria-label', 'Lift the lid');
    lid.addEventListener('click', () => { });
    layer.append(lid);
    return () => { };
  },
});
```

- `layer`: an empty box exactly over the picture. Put everything in it. It may reach outside the picture and then lies above the text. Measure in `%` or `cqw` (1cqw = 1% of the picture's width), so it fits every size.
- `art`: the picture itself. You may hide or move it, but put it back when tidying up.
- `calm`: true when the visitor asked for less motion. Then show the end result without movement.
- `signal`: ends when the document closes. Use it for listeners outside the layer: `addEventListener('resize', f, { signal })`.
- `.doc.lit` and `.doc.held` are on the object while it is touched or dragged. CSS can use them.

Rules:

1. iPad first. Make it work with one finger and no hover, then check the computer and phone.
2. Only `play` parts catch touches. Keep them smaller than the picture, so a tap beside them still looks closer and a swipe down still closes.
3. The Escape key, the ×, the dark area and swiping down must always close the document.
4. Pictures for an effect go in `effects/<name>/`. Make them small WebP files, without metadata.
5. Nothing in the file may quote a private note: the private-text check reads this folder too.
6. Try it before the note is ticked: run `python build.py --all`, open `index.html`, and run `python build.py` when done.
7. Commit only the files of the effect. Ask the user before pushing.
