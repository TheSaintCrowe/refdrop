# RefDrop

I kept losing my reference pictures behind other windows. So I made a board for them that stays on top of everything.

Drop pictures, GIFs and videos on it, from a folder or straight out of your browser. Move them around, make them bigger, crop them, flip them, turn them black and white. You can stick notes on it too. If it gets messy, hit Tidy up.

You can make it see-through and let your clicks go through it, so it can sit right on top of what you're working on.

It saves by itself and you can have as many boards as you want.

Windows only. Nothing gets uploaded anywhere. It only goes online to grab a picture when you drop or paste its web address.

## Keys

These work even when you're in another app:

| Keys | What it does |
| --- | --- |
| Ctrl+Alt+B | Show or hide RefDrop |
| Ctrl+Alt+V | Add what you just copied |
| Ctrl+Alt+T | Let clicks go through it, and back |

These work on the board:

| Keys | What it does |
| --- | --- |
| F | Show everything |
| C | Crop |
| H / V | Flip |
| R | Turn |
| G | Black and white |
| N | New note |
| P | Pick a color off your screen |
| L | Tidy up |
| F1 | All the other keys |

You can change the first three in Settings.

## Where stuff is

| Folder | What's in it |
| --- | --- |
| `app/src` | Everything you see: the board, notes, menus and settings |
| `app/src-tauri` | The part that saves your boards and does the Windows stuff |
| `installer` | The setup program |

## Building it

It's made with Rust, Tauri and React. You need Node and Rust installed, then run `build.ps1`. The setup file ends up in the `build` folder.

## License

It's free. Use it, share it with your friends, whatever. Just don't sell it or say you made it. If you want to use my code in something, ask me first.

Made by @TheSaintCrowe
