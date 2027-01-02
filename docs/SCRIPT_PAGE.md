# The script page

How writing gets out of the game, edited, and back in.

| Step | Do |
| --- | --- |
| Make a fresh page and pack | `npm run handoff` |
| See what the writer's edits would do | `npm run edits -- <file> --dry` |
| Put them in | `npm run edits -- <file>` |
| Check it | `npm run test:script`, `test:engine`, `test:roam` |

`<file>` is the text from the page's Send button, a changed `script-extra/*.txt`,
or the page's saved edits as JSON (`db_list` on the `edits` collection with
`as_file`).

## The document (the easy way)

`writer-handoff/script-doc.html` is the same script as one plain document.
Upload it to Google Drive and it becomes a Google Doc; File > Download makes a
Word file, which Pages opens too. The writer types over lines and adds comments.

To bring it back: export the Google Doc as plain text (or
`pandoc -t plain --wrap=none file.docx -o file.txt`), then
`npm run edits -- <file> --doc --dry`. Read the comments separately: plain text
leaves them out. Unresolved suggestions should be accepted or rejected first.
The grey label's `[code]` says which line it is, so a label that was deleted
only means that line is left as it was.

`npm run edits` sorts everything into: put in, put in but look, held back (with
why), already changed since they wrote it, and notes to act on.

**After a round:** act on the notes by hand, `npm run handoff`, publish
`writer-handoff/script-page.html` again over the same page, and answer notes by
adding a `reply` to their row in `edits`. Rows whose line has changed move to
"Already handled" by themselves.

## How it works

- `scripts/lib/script-lines.mjs` reads the code, JSON and manuscripts and finds
  every string a player can read. `SECTIONS` at the top decides the order and the
  names. Anything no section asks for shows up under "Everything else", so a new
  scene is on the page without doing anything.
- A line's id is made from where it is and what it says. An edit to words that
  have since changed is reported, never forced in.
- Lines other code compares against (`LOCKED`) can only be noted.
- A short phrase inside a longer line that the code picks between (`one thing` /
  `3 things`) isn't listed. It shows as `${part1}`.
