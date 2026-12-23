# Lantern Keeper

A small paper-cutout adventure about light and memory. The island of Hush has forgotten itself, and you have one light left. Your light reveals hidden paths, and leaving some of it behind brings the villagers back.

It plays in a web browser on a phone or a computer, in English, Galician and Slovak.

## Play

Download `lantern-keeper-3-languages.html` and open it in a browser. Everything is inside that one file, so it works without an internet connection. Progress is saved in the browser you play in.

## What each file is

| File | What it holds |
| --- | --- |
| `lantern-keeper-3-languages.html` | The finished game |
| `index.html` | The front page of the web link, which opens the finished game |
| `words.js` | All the text, in the three languages |
| `rules.js` | The map and the rules for light |
| `game.js` | The game itself: drawing, movement, sound and scenes |
| `shell.html` | The page around the game: layout, colors and menus |
| `build.js` | Joins the source files into one page |
| `standalone.py` | Packs that page and its fonts into the finished game |

## Rebuild after a change

You need [Node.js](https://nodejs.org) and Python 3, plus an internet connection for the fonts. In this folder, run:

```
node build.js
python3 standalone.py
```

The new game appears at `dist/lantern-keeper-3-languages.html`. Copy it over the one in this folder to update the finished game.
