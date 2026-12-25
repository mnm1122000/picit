# LAJU! (BETA)

A live trivia show for people in the same room. The host's phone holds the questions and answers. Everyone else's phone is a buzzer. Made by mnm.

Play: https://mnm1122000.github.io/picit/

*Laju* is Malay for "fast". It was called PICIT! until 2026-12-25; the address, the saved data and the relay prefix keep the old name so nothing breaks. The look: a purple game show stage with gold, and the *tikam* board from an old kedai runcit: pull a tab, see what you get.

## Modes

| Mode | Length | How it plays |
|---|---|---|
| **Full Show** | about 45 min | Board 1, three Agak-Agak questions, Board 2 worth double, Last Tikam. |
| **Quick Show** | about 15 min | One small board, one Agak-Agak, Last Tikam. |
| **Siapa Cepat** | 5 to 15 min | One question after another. First to 5, 10 or 15 right. |
| **Just Buzzers** | as long as you like | Ask your own questions. The phones only settle who pressed first. |

2 to 12 players plus the host (Just Buzzers works with 1), solo or in 2 to 4 teams.

## Rules decided

| Question | Decision |
|---|---|
| Host | Reads and judges, doesn't play. Can take back the last 25 steps and correct a score by hand. |
| Team names | Red, blue, green and orange are the colours. The team's leader (first one in it, marked Leader) can change the name at any time, up to 14 letters, or hand the lead to a team mate. The host can do both too. No two teams share a name. Names stay until the room closes. |
| Changing the host | The host can hand over at any quiet moment (lobby, board, after an answer), or a player asks and the host says yes. They swap places: the old host gets the seat and team. Points stay with the person. The room stays on the phone that opened it, and that phone can always take the job back. |
| Categories | The host chooses any of the 85 in the lobby, or none for a surprise. Full Show uses 10, Quick Show 5; too few chosen = the rest is a surprise, too many = drawn from the list. Siapa Cepat needs at least 3 or none. One can still be swapped before the board opens. Everyone can read what a category is about; only the host can open its questions. |
| Buzzer sound | One of eight, or your own voice (up to 1.6 s). |
| Who was first | The earliest finger, not the first message to arrive. See "Fair buzzing". |
| Wrong answer | Lose the value (can be turned off). That player or team is out for this question, everyone else can steal. |
| Who picks next | Whoever was right. Random at the start; last place opens Board 2. |
| Which Came First | Two choices, so one try and no steals. |
| TIKAM tab | Hidden: 1 on Board 1, 2 on Board 2. Only the finder answers. They bet before hearing the question: 100 up to their own points, or up to 500 (1,000 on Board 2) if they have less. A wrong answer always costs the bet. |
| Agak-Agak | Everyone types a number. Closest gets 300, exact gets 600. |
| Last Tikam | See the category, bet in secret (0 up to your points, or up to 500), write one answer. Last place is revealed first. |
| Tie at the end | Sudden death between the tied players. |
| Answer clock | 3, 5, 8 or 10 s (8 to start with; 15 s for a TIKAM). When it runs out the host has 3 s to tap Right, then it counts as wrong and the others can press. |
| Time to press | 10, 15 or 30 s, or no limit (15 to start with). |
| Buzzers open | Right away, or when the host says. In the second case, pressing early opens your buzzer 0.6 s later. |
| Joining late | Allowed, from 0 points. |
| Repeats | A question counts as asked when its tab is torn. It never comes back, in this game or a later one, while anything new is left. The phone that opened the room remembers this, also after closing the browser. A category without enough new questions stays away. "Start over" in the category list wipes the memory. |
| Surprise categories | Mostly Malaysia (four of five) or a mix of everything. Never-played categories come first. |
| Before the board | The host sees a longer explanation to read out, and can open all questions and answers of each category. Players see a short description. |
| Language | Questions are in English, with several Malaysian categories. |

## Your own categories

In the lobby, "Your own categories": the category name, then five lines from easy to hard as `question = answer`. Empty line before the next one.

## The questions

85 categories with 10 questions each (60 about Malaysia), 41 number questions and 30 for the Last Tikam.
The relaxed Malaysian ones (memes, slang, snacks, school days) are in `js/questions-santai.js`, the general knowledge ones in `js/questions-my.js`, world and fun ones in `js/questions-world.js` and `js/questions.js`. The format is explained in `js/cat.js`. What the host reads out is in `js/notes.js`. The memory uses category id + line number, so replace a line instead of moving lines around, and add number and Last Tikam questions at the end. Riskier facts were checked against English and Malay Wikipedia on 2026-12-24.

## Run it

```
node tools/serve.cjs 5194
node tools/test-engine.js
```

- Game: http://localhost:5194/ (`?dev=1` adds bots)
- Test bench, host plus players on one page: http://localhost:5194/tools/bench.html

## How it works

- `js/engine.js` pure rules, runs on the host phone. `js/questions.js` question bank. `js/app.js` screens and host loop. `js/net.js` encrypted messages over public MQTT relays, prefix `picit-tikam-v1`.
- **Fair buzzing:** every phone measures how far its clock is from the host's (`tq` / `ta` messages, best of several). A press carries its moment in host time. The host waits a moment (160 to 700 ms, by the slowest connection) and then takes the earliest. Buzzers light up at the same moment on all phones.
- `js/voice.js` records a buzzer, cuts it to the loud part and stores it as 16 kHz mu-law, which every phone can play. It travels like a photo, on `av/<player>~s`, so like photos it is not encrypted.
- Hosting is a role in the engine (`s.host`), separate from the phone that runs it (`s.owner`).
- Answers only go to the current host's screen, never to players before the reveal. (The whole question bank is in the site's code, so a player who digs there could read it.)

## Limits

- The clock matching is good to roughly 20 ms in tests on one computer. On a bad connection it is worse, so a very close press can go the wrong way.
- A press time comes from the player's phone, so someone with developer tools could cheat.
- Not yet tried on real phones: iPhone sound unlock, vibration, wake lock, camera, microphone.

## Where the ideas came from

Mogul Money (two boards, stealing, hidden wager, final wager), Jeopardy!, University Challenge (interrupting the reader) and the open-source game BuzzOff. All questions, names and art here are our own.
