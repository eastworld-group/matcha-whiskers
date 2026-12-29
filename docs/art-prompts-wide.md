# Landscape terrace art

I used the prompts below as drawing briefs for original vector illustrations. I drew the paths by hand and rasterized them with Sharp at three times the final size, then averaged the samples for smooth edges. No image model was used. Each panorama takes its palette and landmarks from the matching portrait in `assets/game`. The curtain references are `curtain-1.png`, `curtain-2.png` and `curtain-3.png`.

## Shared prompt

Paint the view from the truck on a 2000 × 1000 canvas. Leave two small clouds or banks of mist in the open sky. Compose for a phone that sees only rows 230–669. Group the landmarks between rows 250 and 449 and leave breathing room around the guests. Use flat pastels, rounded silhouettes and thin pale outlines. Leave out characters, writing, texture and foreground props.

Start the straight terrace edge at row 450. Draw a narrow course of pale blocks, then an empty floor. Match the portrait floor colors. Use honey boards (#ffdec0) with horizontal joints at home, in Hokkaido, at Fuji and in Kyoto. Use peach paving (#ffe4d6) with staggered joints in Tokyo and Osaka. Keep the joints lighter than the portrait lines so they recede behind the tables.

## Drawing prompts and attempts

### wide-hills.png

Frame the striped tea slopes between an open cedar gate on the left and one round pink cherry tree beside the tea house on the right. Let the rows curve toward each other below blue hills. Put a low flowering hedge at the terrace edge.

Kept the first composition. The two slopes meet above the middle guest and the blue gate roof stays visible to the left of Kasa.

### wide-tokyo.png

At lilac dusk, run a cream commuter train with warm windows along a low railway bridge. Place the tower to its left. Bring the tiled shop roofs, open gate and coral lanterns in from the edges.

The first rail line stopped short of the right shop. Extended the viaduct behind both shop fronts and through the view inside the gate. Refined the front carriage, then checked that the train still cleared Mochi’s ears.

### wide-hokkaido.png

Set three snow-capped firs against rolling blue and white drifts. Balance them with a snow-covered log cabin and a warm yellow window on the right. Leave the central snowfield open.

The first small fir met Kasa’s ear and the cabin roof nearly touched the phone crop. Grouped the firs more tightly and lowered the roof. Trimmed the log joints at the cabin corners.

### wide-fuji.png and wide-fuji-fog.png

Draw a low blue Mount Fuji just right of center against a pink morning sky, with a flat crown and a scalloped snow cap. Leave a strip of still lake between tea fields. Tuck a small tiled hut into the right bank. For the second view, hide the mountain and pink sky completely behind overlapping white and ice-blue fog.

Kept the first mountain silhouette. Its crown begins at row 252 around x = 1123. The first fog study changed the far waterline color. Gave both pictures one waterline and shared the entire lake, banks, hut and decking. Matched even the partially covered edge pixels of the foreground to avoid a fringe during the fade.

### wide-kyoto.png

Layer coral maples and apricot foliage below dusky hills. Let the pagoda rise in the opening between Mochi and Yuzu. Keep the gate, a few stones, a low mossy hedge and a cluster of bamboo at the tea house.

Lowered the tallest bamboo after its leaves were cropped on the phone. Moved two maple leaves back onto the red canopy and deepened the small leaf accents.

### wide-osaka.png

Frame a violet canal with festival stalls, lanterns and pink blossoms. Put a pale castle with blue-green roofs left of center and arch a warm wooden bridge over the water to its right. Keep the reflections short.

The first stalls hid behind the guests and tree trunks extended below their counters. Raised the blossoms, kept the trunks out of view and added two short strings of lanterns above the stalls. Broke up the bridge reflection. In the last pass, anchored the lantern cords to the roofs and posts. The outer guests still cover part of the stalls, while the castle, lanterns and bridge remain visible.

### valance.png

Draw a 480 × 130 transparent repeat. Carry a honey beam across rows 0–34. Hang four indigo panels with round lower corners at 120-pixel intervals. Alternate warm white paw prints and tea leaves. Match the curtain cloth (#627bb9), brown outline (#502a17) and warm white (#fff4eb).

The first tiled preview showed an awkward join between the leaf vein and stem. Shortened the vein and adjusted the lower outline to reach row 122. The sides use six pixels of brown and the hem uses seven, following the weight of the first curtain.

## Checks on the selected exports

- Inspected seven sheets with the portrait beside the panorama, the phone crop at 844 pixels wide and the tablet crop from rows 70–849. The phone views use 80-pixel-tall Kasa, Mochi and Yuzu from their wait sprites behind three copies of `table.png`.
- All seven PNGs are opaque RGB at 2000 × 1000. All 2000 columns change color from row 449 to the uniform terrace edge on row 450 in every picture.
- The Fuji pair has zero differing pixels from row 389 down and zero across the 174,797 pixels of the shared lake and shoreline mask above the terrace.
- The valance is RGBA at 480 × 130. Columns 0 and 479 match in all four channels. Checked two copies side by side and verified transparency in the gaps and below the hems.
