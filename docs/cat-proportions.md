# How a cat is built

Every sitting cat has the same build. The numbers come from the paintings of Mt Fuji, the river and the table (`story-sunrise`, `story-river`, `story-under`). The unit is the width of the head without whiskers.

| Part | Size |
|---|---|
| Whole cat, ear tips to ground | 1.54 (1.44 to 1.64) |
| Head, ear tips to chin | 0.86 (0.78 to 0.93) |
| Head without ears | 0.72. Wider than high, but round and never flat |
| Narrowest place under the chin | 0.62 to 0.90 |
| Body at its widest | 0.99 (0.92 to 1.05), low down, like a soft pear |
| Body that can be seen under the chin | about 0.68 |
| Ears | tips 0.57 apart (0.48 to 0.68), 0.14 above the skull (0.09 to 0.20). Short, with round tips, close together |
| Eyes | 0.31 above the chin, 0.40 apart, 0.075 wide |
| Front paw | 0.24 wide, 0.16 high, on the ground, close to the middle |

- `docs/cat-reference-back.png` and `docs/cat-reference-front.png` are two painted cats on the canvas of a talking cat: 640 x 760, head 460 wide, ground at 748, outline 12. New cats are drawn over them, and the outline of the first one is the outline of everybody.
- `python3 tools/cat-proportions.py <pictures>` measures finished pictures and fails when one is built differently. `tools/web-pictures.py` runs it on every new talking cat, so a wrong one never gets into the game.
- Clothes follow the body and never make the head look wider: a shawl adds at most 0.04 on each side.

## No long arms
A bare strip between clothes and outline looks like a long arm. So clothes go all the way around the body, the front legs are only short round paws that peek out at the bottom, and the paws have their own colour with a clear edge.
