# 🔥 Animated token

[Русский](README.ru.md)

Tokens in Foundry VTT 14 breathe, their hair and clothes sway, blades glow and hands burn. No video is needed: the video card moves an ordinary picture.

## Installation

In Foundry: **Add-on Modules → Install Module**, paste the manifest link:

```
https://github.com/BurnSIx-hub/burn-animated-token/releases/latest/download/module.json
```

## How to bring a token to life

1. Open the token's settings, the appearance tab, and press **Bring to Life** under the picture.
2. Paint what should sway: **Hair** or **Cloth**. It is better to make each lock a separate area, there can be five of them.
3. Check the arrow: it goes from where the lock is attached to its loose end. The module places it by itself, and you can draw it anew with the **Arrow** tool.
4. Paint the face, hands and weapons white (**Keep Still**) if they are dragged along by the hair.
5. In **Breathing**, drag the circle to the chest and the line to the belt.
6. With **Effect**, add a glow, haze, fire or something else, if you want one.
7. Press **Save**.

The token moves in the window while you paint. The mouse wheel zooms, the right button moves the picture, Ctrl+Z undoes a step. A pen works too: its back end erases.

Two files appear next to the picture: `Name.live.webp` (the picture) and `Name.live.json` (the movement). The original picture does not change. For pictures from the folders of Foundry itself, systems and modules the files go to the `animated-tokens` folder.

The button is shown to those who are allowed to upload and browse files. To change the movement, press **Bring to Life** again.

A character comes to life everywhere at once. Bring its token on a scene to life, and the prototype comes to life too, so the next token you place already moves. Bring the prototype to life, and so do the tokens of that character on the open scene. Tokens linked to the actor's data come to life on the other scenes as well. All this works for the same picture only. If you give the prototype a new picture, its tokens on the open scene take it too. A token with another picture stays as it was: press **Bring to Life** in its own settings.

If you replace the original picture with a new one under the same name and press **Bring to Life** again, the module takes the new picture and keeps the paint. The live copy is saved under a numbered name, for example `Name-2.live.webp`.

## Head and arms

1. Press **Head** and paint the head together with its hair and hat. The arrow goes from the neck to the crown.
2. Press **Arm** and paint the arm together with what it holds. The arrow goes from the shoulder to the wrist.
3. Choose the **Intensity**. At one the movement is barely noticeable, at zero there is none. Above one and a half the shoulder swings no wider, the elbow and the hand do.

The head turns as a whole, so the face does not stretch. Each part moves in its own rhythm, not in step with the breathing. There can be up to three of them, for example the head and two arms.

## Fingers

1. Press **Fingers** and draw a line along each finger, from the knuckle to the tip. Start with the little finger: they tap in the order they are drawn.
2. If a finger bends in the wrong place, drag the points to the knuckle, the joint in the middle and the tip.
3. Choose the intensity, the speed and the frequency.

Now and then the fingers drum on what they lie on, then rest. This is how arms crossed on the chest come alive, which are better left alone with **Arm**. There can be up to ten lines.

## Effects

There are nine kinds: glow, haze, smoke, fire, sparks, shimmer, lightning, bubbles and snow. A token can have up to six effects.

Press **Effect**, choose the kind and paint the place. **Fill** paints the whole figure. An effect may go beyond the edges of the figure and overlap hair and cloth. Smoke, fire, sparks and bubbles rise above the painted place.

Each kind has its own usual color. Choose another one in the palette, and the arrow button next to it brings the usual one back. **Behind the Token** puts the effect behind the figure, for example a fiery aura.

Effects are drawn in the token's picture, so they do not light up the scene and go dark together with it.

## Blinking

1. Press **Eye** and draw a line from the corner of the eye at the nose to the corner at the temple. The module finds the lids, the lashes and the color of the skin by itself.
2. Press **Close** and see how the lid lies. If it is off, drag the points.
3. If a lock of hair falls over the eye, choose **Lock** and draw a line along it: the lid will go under the hair. An eye can have up to six.
4. Do the same for the other eye. There can be up to four.

**Frequency** sets how often the token blinks. The pauses always differ, so tokens on a scene do not blink in step.

**Light in the Eyes** sets how brightly a slow glint shines on the iris as it wanders. The module looks for the iris by itself. If it was not found or the circle is off, choose **Iris**, press on the pupil and pull to its edge.

## Living ring

Press **Ring** and choose the kind: dawn, gemstones, shards, embers, ice, vine, chains, water, a black hole, eyes of the abyss, treasure of the sea, a sleeping dragon, bones and souls, stained glass, seraph wings, a rune stone, a moonlit forest, black roses, a theatre of masks or an infernal gate. The ring appears where Foundry has its own and takes its place, the figure stays in front of it. Drag the ring to move it, pull its outer edge to change the size.

Another **Color** repaints the sky, the gemstones, the runes, the fire, the ice, the chains, the water or the gas around the black hole. Gold stays gold, and on the vine only the leaves change. In the painted rings the light changes its color, wood, stone and bone stay as they are. The arrow button brings the usual colors back. **Background** sets how dark it is inside the ring.

If the usual ring is on, the living one flashes along with it, for example at damage or healing. Its settings do not change. Turn the animation off, and it comes back.

A firebird flies in the stained glass, four guardians hold the rune stone, an owl sits on a branch in the moonlit forest, a hawkmoth comes to the black roses, the masks of the theatre come alive one after another, and demons climb over the infernal gate. If you do not want them, clear the checkbox, and the ring stays without them. The black roses, the theatre and the gate can have scenery behind the figure: select the **Scenery** checkbox.

The pictures for the last eleven rings were made with the help of an AI image generator, their movement is the module's own.

## Wind

**Gusts** decide how uneven the wind is in each area of hair and cloth: at zero they sway evenly, at the maximum they calm down and then flutter to one side.

## Ready-made live tokens

Put both files side by side and choose `Name.live.webp` as the token's picture. If the ring is on, set the same file as the ring's picture too.

Rotation, tint, hiding and different looks work as with any token. Without the module `Name.live.webp` is still an ordinary picture.

The animation can be turned off in the module's settings. Each player decides for themselves. On a weak computer try **Light Animation** there first: living tokens are slightly less sharp and, when the game is slow, drawn less often, but stay alive.

## Limitations

- The module shifts what is drawn but does not paint what was hidden under a lock. The greater the strength, the more visible the edges.
- Arms held away from the body move best. Leave crossed arms, hands on the belt and hands at the face unpainted: they would pull the body along.
- Fingers that lie apart on something plain tap best. A clenched fist has not been checked.
- With a wide swing small gaps may show under the arm.
- A fringe over the face and a tail come out worse with the brush than braids and a cape.
- An effect fades out at the very edge of the picture. If the token is cropped tightly, an aura or smoke will be cut short: leave some empty space around the figure. An arm, a weapon or a hat at the very edge will also be cut off as it moves.
- If a token takes a random picture from a set (`Goblin*.webp`), live copies in the same folder get into the set too. Keep them elsewhere.
- On very dark or tiny eyes blinking is hardly visible. Eyes behind glasses come out badly.
- The module does not find the iris in dark, tiny or glowing eyes. Circle it yourself or leave the eyes as they are.
- Video tokens (webm) are left alone.
- Not checked: a weak computer, Safari, a real graphics tablet.
