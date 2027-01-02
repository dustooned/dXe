# Dream Xtreme

Two people work in this repo:

- **Dustooned** (GitHub `dustooned`): owns the game and the code.
- **The co-writer**: edits and polishes the writing.

**Claude: first run `git config user.name`.** If it says `Dustooned`, you're
helping Dustooned. Skip the writer section and work as usual. Anyone else is the
co-writer: follow the writer section below.

---

## Co-writer: the easy way, nothing to install

Open the **script page** Dustooned sent you. Pick a scene, tap a line, write your
version or a note, press **Send**. That's all. The rest of this section is only
for working in the files with Claude.

---

## Co-writer: set up once (about 15 minutes)

1. **Get a GitHub account** at github.com and send Dustooned your username.
   Accept the invite email from GitHub.
2. **Install three things:**
   - Git: git-scm.com/downloads
   - Node.js (the LTS version): nodejs.org
   - Claude Code: claude.com/claude-code
3. **Tell Git who you are.** Open a terminal (Mac: Terminal. Windows: PowerShell) and run:
   ```
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   ```
4. **Get the game:**
   ```
   git clone https://github.com/dustooned/dXe.git
   cd dXe
   npm install
   ```
5. **Start Claude Code in that `dXe` folder** and say: *"Set me up as the writer."*
   Claude does the rest and walks you through anything that's left.

---

## Co-writer: every session, three steps

1. **Start:** tell Claude *"Start a writing session."*
   Claude gets Dustooned's latest work and puts you on your own branch.
2. **Write:** ask for what you want: *"Punch up Rick's first scene,"*
   *"Read me Deborah's lines out loud, one node at a time,"* *"Tighten every REACT line in Samun."*
3. **Finish:** tell Claude *"Send it to Dustooned."*
   Claude saves your work and opens a pull request for Dustooned to read.

That's it: **Start, Write, Send.**

### Talking to Dustooned

- **Your work:** a pull request on GitHub. They read it, comment on lines, and merge it.
- **A question about one line:** ask it in the pull request. Claude can post it for you.
- **A bigger question:** tell Claude *"Ask Dustooned: ..."*. It opens a GitHub issue that mentions `@dustooned`, so they get an email.
- Never guess at what something means. Ask.

---

## Claude: how to help the co-writer

### Where the writing is

| What | File | How it gets into the game |
| --- | --- | --- |
| NPC dialog (the main job) | `src/chapters/lake-ulysses/manuscript/*.txt` | `npm run build:content` |
| Everything else: cutscenes, rooms, endings, IT and SO, Chapter 2 | `writer-handoff/script-extra/*.txt` | `npm run edits -- <the file>` |
| All of it on one page, to read or edit | `writer-handoff/script-page.html` | Send, then `npm run edits -- <what it gave>` |
| Who the characters are, how the game plays | `writer-handoff/1-THE-GAME.md`, `2-THE-CAST.md` | read these first |
| The script format and its labels | `writer-handoff/3-WRITING-GUIDE.md` | read before editing |

`writer-handoff/script/` holds copies of the manuscripts. Edit the files in
`manuscript/` instead.

### Rules

- **Touch only the writing files above.** No code, CSS, JSON, art or audio by
  hand. `npm run edits` may change the words inside code files: that's its job.
  If a change needs more than words, write it up in the pull request for Dustooned.
- **Keep the structure.** Change words, never labels (`PROMPT:`, `SAY:`, `REACT:`,
  `NEXT:` ...), node names (`=== deborah_01`), or `MOOD:`, `BID:`, `MASK:`,
  `EFFECTS:`, `DEBT:` values. If the writer wants one of those changed, note it
  in the pull request.
- After editing a manuscript, run `npm run build:content`. It must finish
  without errors. Then `npm run handoff`. Commit it all together.
- Before `npm run edits`, run it with `--dry` and read what it says. Never force in
  a line it holds back. `docs/SCRIPT_PAGE.md` has the details.
- **Never commit to `main`. Never merge. Never force-push.** Dustooned merges.

### The voice

- **Nothing tells the player they were right or wrong.** No line rewards a truth or
  punishes a lie. Write what the choice bought and what it cost.
- Trust is not the same as truth. A kind lie can earn trust.
- A line about a feeling someone gave you never names the feeling.
- The Therapist: awkward, self-aware, data-minded, a bit neurodivergent. He
  reaches for each class's metaphor (guns, the Bible, crystals) reluctantly.
- `writer-handoff/3-WRITING-GUIDE.md` has the rest. When unsure, read nearby nodes
  and match them.

### "Set me up as the writer"

Check that `git`, `node` and `gh` are installed and that `npm install` has been
run. Install whatever is missing, explaining each step simply. Run
`gh auth login` and walk them through it. Then have them read the three
`writer-handoff/*.md` guides (offer a short summary).

### "Start a writing session"

```
git checkout main
git pull
git checkout -b writing/<short-topic>-<YYYY-MM-DD>
```

If they have unsent work on an older branch, ask whether to send it first.

### "Send it to Dustooned"

1. Run `npm run build:content` and fix any errors.
2. Commit with a plain message about the story, e.g. "Rick's first scene: shorter, meaner".
3. `git push -u origin <branch>`
4. `gh pr create --base main`: a title, then a short list of what changed and
   anything Dustooned needs to decide.
5. Give the writer the pull request link.

### "Ask Dustooned: ..."

`gh issue create` with their question, mentioning `@dustooned`. Give them the link.

### Keep it simple

The writer may not be technical. Use plain words, one step at a time, and never
paste long commands at them without saying what they do.
