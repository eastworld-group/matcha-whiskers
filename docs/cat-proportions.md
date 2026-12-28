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
| Eyes | 0.32 above the chin, 0.38 apart, 0.06 wide |
| Front paw | 0.24 wide, 0.16 high, on the ground, close to the middle |

- `docs/cat-guide.png` is this cat on the canvas of a talking cat: 640 x 760, head 460 wide, ground at 748. New cats are drawn on top of it.
- `python3 tools/cat-proportions.py <pictures>` measures finished pictures and fails when one is built differently.
- Clothes follow the body and never make the head look wider: a shawl adds at most 0.04 on each side.

## No long arms
A bare strip between clothes and outline looks like a long arm. So clothes go all the way around the body, the front legs are only short round paws that peek out at the bottom, and the paws have their own colour with a clear edge.
