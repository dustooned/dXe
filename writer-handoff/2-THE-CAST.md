# 2 — The Cast

Every character has a color. It's their accent in the game — portrait
border, nameplate, their whole visual signature. Worth knowing because
it's the fastest shorthand for who you're writing.

| | Character | Color | Where |
| :-- | :-- | :-- | :-- |
| ⚪ | **THERAPIST** | Clinical grey `#9aa0a6` | A voice on the phone |
| 🟡 | **DEBORAH** | Gold `#ffd700` | Her condo, third floor |
| 🟦 | **RWANDA** | Teal `#00ced1` | The alley behind the bar |
| 🔵 | **SAMUN** | Royal blue `#4169e1` | The gas station, night shift |
| 🔴 | **RICK** | Brick red `#b22222` | The biker bar |

**On the phone** (once they're your contact) each wears the color of the
feeling they live in, and that's the feeling they see in people when they
misread them: Deborah Sadness, Rwanda Anxiety, Samun Happy, Rick Anger. The
Therapist stays grey and reads people most accurately.

**Their voices** (SAM, one word at a time):

| Who | Voice | Call: hello / bye | Reaction: good / bad / neither | Farewell |
| :-- | :-- | :-- | :-- | :-- |
| Therapist | tired, nasal | "Browning." / "Take care." | "Mmm hmm." / "Hmm." / "Okay." | — |
| Deborah | bright, wobbly | "Hello, dear!" / "Bless you." | "Oh, honey." / "Well!" / "Mmm." | "God bless you, sweetheart." |
| Rwanda | dry, unhurried | "Yeah?" / "Later." | "Huh." / "Right." / "Sure." | "Don't be a stranger." |
| Samun | quick, bouncy | "Yo!" / "Peace!" | "Ha!" / "Oof." / "Yeah yeah." | "Catch you later, man!" |
| Rick | low, clipped | "What." / "Yep." | "Heh." / "Tsk." / "Uh huh." | "Watch yourself out there." |
| Pastor Gabriel | slow, deep | "Welcome, child." | "Amen." (confess) / "Shame." (double down) | "Samael." (his name) |

---

## ⚪ THERAPIST — the tutorial

**Charles Browning.** The game only calls him THERAPIST; his name
appears once, on the FEELZ provider card. **Never seen.** A voice
through the app on your phone. He's an LCSW
(licensed clinical social worker) at a community clinic: 40+ clients,
back-to-back calls, typing his notes while you talk. He's also somehow
a guru. He speaks in small aphorisms, like something off a meditation
retreat ("Weather, not a verdict"), then his actual day pulls him back
("then I have to take my two o'clock"). Tired but warm, never cruel. The
wisdom is real, and so is the caseload.

He teaches the whole game without explaining any of it — you learn what
swiping left does by feeling how he takes it. **Never let him explain a
mechanic.**

He's the tutorial, and he's also the FEELZ app the player opens when
their phone buzzes at the lake. Two exchanges, and each one makes the
player use one new thing for the first time:

1. *"How are you walking in today? Just point."* The player picks a
   feeling, and he describes it back in an image. **Feelings are
   symbols only. He never names one.** After this, the four meters
   appear ("four little lines").
2. *"What happened in the dream?"* After this, the lake gauge (Truth Debt as water quality, with fish) appears, and
   he hints at what it counts without saying "lies."

Then homework (one surreal line per class), a closing line that depends
on how the dream question went, the call ends, and IT and SO get the last
word. All of it is in `script/1-therapist.txt`.

---

## 🟡 DEBORAH — grief, sealed shut

A dingy condo, half rented out, half prayer closet.

**What she says:** God took her son when He needed him.
**What's true:** she needs that to be true more than she needs it to be
kind.

She's devout, brittle, and smiles too wide when you get close. Push and
she flinches, then — maybe — nods, barely, and it costs her. Agree with
her and she hardens another layer and thanks you for it. Agreeing is the
single most expensive lie in the chapter.

**Voice:** she speaks in the language of faith, not the language of
therapy. *"God took my boy when He needed him"* — never *"faith is how I
process grief."*

---

## 🟦 RWANDA — tired of being made digestible

Posted by the takeout window, neon overhead, sequins.

**What she says:** *"Why do I gotta sand myself down just to be
digestible?"*
**What's true:** exactly that. She's not confused about her situation.
She's watching to see whether you'll be honest about it.

Queer, femme, an artist. Direct. She clocks a placating line instantly
and goes flat when she hears one. Every lie available with her is a small
social-lubrication lie — *"it's not that bad here"* — the kind that costs
you nothing to say and lands like a door closing.

She's also the only one who gets genuinely warm when you're honest:
*"Okay. You're alright."*

---

## 🔵 SAMUN — deflecting, and grateful when caught

Gas station, graveyard shift, wiping his hands on a rag that stopped
being clean a long time ago.

**What he says:** *"Everyone's hooked on something. Mine's just more
honest."*
**What's true:** he wants the pain to stop and he's built a whole
argument for why that's fine.

Jokes as armor. Visibly relieved when you play along, visibly caught when
you don't. The important thing about his truth path: **it doesn't fix
anything.** He looks at you — *really* looks — and that's all. Don't
write him a rescue.

---

## 🔴 RICK — proving something to someone who isn't there

The biker bar, back to the wall, blood on his knuckles that isn't his.

**What he says:** a guy looked at him wrong, and now that guy's jaw is
broken, and that's just how it works out here.
**What's true:** he's terrified he isn't a real man unless somebody
bleeds for him.

Terse, defensive, performing hard enough to drown out the question
underneath. Agree with him and he locks in permanently. Name it and
something cracks in his face — he almost answers. Then he doesn't.

**One special thing:** if the player has burned enough trust before
reaching him, Rick won't talk to them at all. *"Word gets around. I know
what you are."* Door stays shut. He's the only character who can lock the
player out.

---

## Also in the chapter

**PASTOR GABRIEL** — the Reckoning. The local evangelical pastor, waist-deep
in the lake, running an altar call. Warm and terrifying at once: grace and a
ledger ("God don't keep a ledger. I do. For Him."), welcome and surveillance
("Everybody's welcome. Everybody's watched."). He chose the name Gabriel,
the town still calls him Sam, and his mother named him Samael (the Angel of
Death), which he tells you right before he holds you under. He knows your
FEELZ check-in answers without being told. Confessing to him is never quite
enough. His lines are in `src/chapters/lake-ulysses/content/pastor.json`,
and each one changes with the player's answers and how dirty the lake is.

**BOB BAITER** — the councilman in the opening ad. Not someone you talk
to. He delivers the lake's official story straight to camera, cheerfully,
including the parts that contradict it. He's the game's first lie, told
to the player before they've made a single choice of their own.

---

# Chapter 2: Flamingo Express

Everyone here talks like a small child. The Therapist and the rest are not in
it by name.

- **THE GIRL.** Small, practical, polite to furniture. She is going to go find
  Daddy. She says sad things as plain facts.
- **RABBIT.** Her first toy, worn soft. This chapter's Therapist: he counts
  things and means well. He can't get wet.
- **IT** and **SO.** Two flamingos on her keychain. IT is hollow plastic and hears
  everything twice. SO is stuffed and would like you to hold its wing. Thoughts,
  so no quotation marks.
- **FISH.** Won't admit there was ever a yard here. If it was always a lake, then
  nothing was lost.
- **NARRATOR.** Reads the scene off a storybook page with a big first letter.
