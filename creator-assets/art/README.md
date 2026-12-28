# Pictures on the drawn screens

Files here are used as they are. Replace one, or add one, and the next run draws with it; nothing else needs to change.

## `tiles/`: the pictures on video tiles of the home screen

A tile for a YouTube video or a local video shows a picture. (An Apple Music tile shows no picture, as in the app.)

- **For one song:** `tiles/<song>.webp` (or `.png`, `.jpg`, `.svg`), where `<song>` is the song's title from `data/songs.json` in lower case, letters and digits only, words joined by `-`. "BAILE INoLVIDABLE" is `baile-inolvidable`, "Die With A Smile (Salsa)" is `die-with-a-smile-salsa`, "Vaivén" is `vaiven`.
- **For every other song:** `tiles/default-1.svg`, `default-2.svg`, … One of them is picked per song, always the same one for the same title. Add or remove defaults freely; at least one must stay.

Size: 525 × 312 pixels or larger in the same shape (the tile is 175 × 104 points, drawn at three times that). The picture is cropped to fill the tile and its corners are rounded by the screen. Keep the top-left 40 × 40 points calm: the source badge sits there.

Only pictures RePasito may hand out: these end up in files creators post. No album covers and no video thumbnails.
