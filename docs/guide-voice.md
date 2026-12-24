# Recording Pip's voice

Pip already talks in soft made-up babble. Record a line, save it under its file name, and the game plays that instead. You can do one line or all of them: whatever is missing keeps babbling.

## How to add a line

1. Record one line per file, as an MP3. In Windows Sound Recorder, choose MP3 as the recording format in its settings.
2. Save it in `public/voice/guide/` under the exact name in the tables below, all lowercase.
3. Reload the game. Add `?tour` to the address to see the tour again.

The game cuts the silence at both ends and evens out the volume, so don't worry about either. If you change the words, change them in `src/guide/settings.js` too, because the subtitles come from there.

This repository is public. Anyone can listen to a recording once it has been pushed.

## Her voice

High, soft, breathy and warm. Talk as if he were right next to you, and smile while you do. If it starts to sound squeaky or strained, go lower and quieter.

Sit close to the microphone, a little to one side so your breath doesn't thump. Use your own voice. Don't copy a real singer or a character that already exists, and don't use clips of one.

| Mood | How it changes |
| --- | --- |
| Shy | Quieter and slower, more breath than voice |
| Happy | Lighter and quicker, going up and down more |
| Amazed | Long, open vowels |
| Calm | Slow and even |
| Sleepy | Lower, slower, almost a sigh |
| Scared | Thin and a little shaky |

## At the door

| File | She says | How to say it |
| --- | --- | --- |
| `psst.mp3` | Psst… over here… | A whisper from behind the door. She hopes he hears it, and hopes he doesn't. Let "here" trail off. |
| `behind.mp3` | Um… behind you… | Still nearly a whisper, a bit louder. She's embarrassed for both of them. |
| `hello.mp3` | Oh! Um… hi, Cipe. | A tiny gasp on "Oh!", lose your nerve on "um", then a soft, warm "hi". |
| `name.mp3` | I'm Pip! | Suddenly brave. Quick and bright, going up on "Pip". |
| `follow.mp3` | Come on… I'll show you my favorite spot! | Starts like a secret and ends excited. |

## On the way

| File | She says | How to say it |
| --- | --- | --- |
| `wait-1.mp3` | Cipe? This way! | Calling from a few steps ahead. Light and cheerful, not a shout. |
| `wait-2.mp3` | It's okay… I'll wait for you. | Gentle and patient, in no hurry at all. |
| `wait-3.mp3` | Mm… are you coming? | Sleepy after a long wait. Stretch the "mm". |
| `found.mp3` | There you are! | Quick, relieved and happy. |
| `later.mp3` | Okay… come find me at the big globe! | A small sigh on "okay", then cheerful again. |

## The fall

| File | She says | How to say it |
| --- | --- | --- |
| `wah.mp3` | Wa—wah! | A surprised little yelp. It's cut off after half a second, when she hits the ground. |
| `trip.mp3` | …What? I was just looking at the ground. | Eyes shut, nose in the air, as if nothing happened. The more serious, the funnier. |

## When he looks at something

| File | She says | How to say it |
| --- | --- | --- |
| `look-me.mp3` | W-what? Is it my hair? | He's staring at her. Flustered and breathy, with a small laugh in it. |
| `look-tower.mp3` | Whoa… it's taller every time. | Quiet awe. Take your time on "whoa". |
| `look-wind.mp3` | They spin all day… hehe, so dizzy. | Dreamy, a giggle in the middle, and a wobbly "dizzy". |
| `look-garden.mp3` | All those leaves! It's like a cake. | Delighted. "Cake" is the best part. |
| `look-hall.mp3` | It's all glass… so don't run in there. | Impressed, then a pretend-serious warning. |
| `look-sea.mp3` | Mm… listen. The water's breathing. | Almost a whisper, and slow. Leave a gap after "listen". |
| `look-sky.mp3` | The clouds make me sleepy… | Half a yawn. Let it fade away. |
| `look-door.mp3` | Your door's still there. I checked. | Kind, and a bit proud of herself. |

## At the globe

| File | She says | How to say it |
| --- | --- | --- |
| `tada.mp3` | Ta-da! This is the Orbit Garden! | Proud and bouncy, arms wide open. |
| `quiet.mp3` | When it's quiet, you can almost hear it spin. | Soft and calm, with your eyes closed. |
| `noise.mp3` | …Wait. Did you hear that? | The smile is gone. Small, breathy, a little shaky. |

## Little sounds

She never makes the same one twice in a row, so make each a bit different.

| File | Subtitle | How to do it |
| --- | --- | --- |
| `giggle-1.mp3` | Hehe! | Two quick, bright ones. |
| `giggle-2.mp3` | Hihihi! | Three, high and fast, as if you're trying to hold it in. |
| `giggle-3.mp3` | Ehehe… | Embarrassed, trailing off. |
| `giggle-4.mp3` | Fufu… | Behind your hand, mouth nearly shut. |
| `gasp-1.mp3` | (gasps) | One quick breath in, no voice. |
| `gasp-2.mp3` | Ah! | A short breath in, then a tiny "ah". |
| `gasp-3.mp3` | Oh! | Rounder and softer than the last one. |
| `mm-1.mp3` | Mm! | Lips shut, going up, like a yes. |
| `mm-2.mp3` | Mm-hm! | Lips shut, two notes, nodding. |
| `mm-3.mp3` | Mm… | Lips shut, going down, content. |
| `yawn-1.mp3` | (yawns) | A big one: a long breath in, a long sigh out, lips closing at the end. |
| `yawn-2.mp3` | Fwaah… | She tries to hide it and can't. |
| `yawn-3.mp3` | Aah… mm… | It sneaks up on her. |
| `effort-1.mp3` | Hup! | A tiny jump. |
| `effort-2.mp3` | Nn! | Pushing herself up off the ground, lips shut. |
| `effort-3.mp3` | Eh… phew. | Getting up, then letting the breath go. |

## Her tune

`hum.mp3` is the tune she hums while she walks. It's new, made for this game, so please keep to these notes. She already hums it in the tour, so you can learn it by ear.

Hum it once, lips shut, soft and relaxed. It's 16 seconds long at 120 beats a minute (two a second), in four breaths of eight beats. It repeats by itself, so leave the last beat silent. The numbers are beats.

| Breath | Notes | The same in do-re-mi (G is do) |
| --- | --- | --- |
| 1 | D ½, G 1, A ½, B 1½, G ½, E 1, G ½, D 2, rest ½ | so ½, do 1, re ½, mi 1½, do ½, la 1, do ½, so 2, rest ½ |
| 2 | D ½, G 1, A ½, high D 1, B ½, A ½, A 3, rest 1 | so ½, do 1, re ½, high so 1, mi ½, re ½, re 3, rest 1 |
| 3 | B ½, high D 1, B ½, A 1, G ½, E ½, G 1, A ½, E 2, rest ½ | mi ½, high so 1, mi ½, re 1, do ½, la ½, do 1, re ½, la 2, rest ½ |
| 4 | D ½, E ½, G 1, A ½, F♯ 1, E ½, G 3, rest 1 | so ½, la ½, do 1, re ½, ti 1, la ½, do 3, rest 1 |

D, E and F♯ (so, la and ti) are the ones just below G. High D is the one above it.
