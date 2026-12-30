// Puzzles 1 to 5 each paint one stage of the landscape, from the far distance forward.
export const LANDSCAPE = {
  alpine: ['the sky', 'the mountains', 'the lake and its woods', 'the alpine meadow', 'the stream and its firs'],
  forest: ['the canopy light', 'the misty trees', 'the mossy floor', 'the stream', 'the great trunks'],
  river: ['the sky', 'the far mountains', 'the wooded hills', 'the green banks', 'the river'],
  coast: ['the evening sky', 'the beach', 'the sea', 'the surf', 'the sea stacks']
};

// Made with the paintings. The 23 things puzzles 6 to 24 add, and where the two pieces of each sit on the 1600 x 1000 canvas:
// first the plants and surroundings, then the animals that follow.
export const ADDITIONS = {
  alpine: [
    ["the first lupines", [280, 623], [488, 752]],
    ["streamside stones", [665, 647], [726, 709]],
    ["a stand of young firs", [27, 463], [1159, 179]],
    ["scarlet paintbrush", [64, 659], [403, 747]],
    ["a second bank of cloud", [849, 3], [416, 693]],
    ["pink heather", [35, 672], [222, 638]],
    ["a snowmelt waterfall", [387, 361], [527, 145]],
    ["a tall old fir", [0, 276], [152, 750]],
    ["white avalanche lilies", [351, 683], [1216, 753]],
    ["mossy boulders", [217, 688], [301, 654]],
    ["beargrass plumes", [98, 629], [227, 704]],
    ["the far fir ridge", [0, 445], [994, 571]],
    ["purple asters", [112, 725], [362, 841]],
    ["a great fir on the east bank", [1164, 229], [1368, 751]],
    ["huckleberry bushes", [107, 687], [1239, 644]],
    ["orange columbine", [0, 728], [449, 811]],
    ["reeds at the water", [592, 633], [811, 787]],
    ["a berry thicket", [375, 757], [201, 758]],
    ["golden summer grasses", [0, 641], [1139, 805]],
    ["a silvered fallen log", [45, 863], [159, 815]],
    ["a lupine hillside", [51, 663], [970, 695]],
    ["a carpet of wildflowers", [0, 697], [431, 751]],
    ["golden evening light", [102, 0], [481, 472]]
  ],
  forest: [
    ["the first sword ferns", [101, 622], [574, 832]],
    ["moss on the great trunks", [184, 0], [357, 679]],
    ["a mossy arch overhead", [0, 120], [522, 59]],
    ["stones in the stream", [628, 622], [663, 743]],
    ["white trillium", [200, 693], [452, 736]],
    ["a nurse log", [1009, 613], [1050, 727]],
    ["hanging moss curtains", [21, 157], [418, 83]],
    ["wood sorrel underfoot", [0, 711], [373, 793]],
    ["an arch from the east", [845, 108], [1035, 62]],
    ["chanterelles and toadstools", [108, 737], [248, 895]],
    ["salmonberry blossoms", [18, 678], [523, 620]],
    ["shafts of morning sun", [350, 0], [427, 315]],
    ["giant ferns by the path", [0, 715], [496, 618]],
    ["skunk cabbage lanterns", [422, 703], [689, 577]],
    ["shelf fungus and lichen", [217, 239], [278, 347]],
    ["a carpet of bunchberry", [19, 748], [143, 673]],
    ["old-growth giants beyond", [63, 0], [1164, 68]],
    ["a huckleberry tangle", [115, 707], [362, 748]],
    ["a little forest fall", [643, 527], [732, 544]],
    ["foamflower and fern gullies", [0, 689], [1155, 827]],
    ["moss over everything", [77, 140], [931, 117]],
    ["wild rhododendron", [0, 637], [164, 652]],
    ["the whole hall alive", [30, 0], [762, 454]]
  ],
  river: [
    ["round river stones", [389, 608], [754, 635]],
    ["streamside rushes", [188, 572], [488, 664]],
    ["yellow monkeyflowers", [67, 643], [291, 687]],
    ["a bigleaf maple", [97, 402], [330, 698]],
    ["a quiet duck pool", [515, 763], [689, 814]],
    ["red-osier dogwood", [29, 649], [1154, 601]],
    ["a leaning snag", [442, 443], [591, 365]],
    ["a riffle of white water", [476, 634], [676, 707]],
    ["spruces along the bend", [0, 264], [779, 165]],
    ["blue camas", [0, 640], [239, 749]],
    ["a drift-log jam", [970, 733], [1097, 705]],
    ["cottonwoods turning gold", [0, 398], [532, 111]],
    ["sword ferns in the shade", [8, 666], [419, 749]],
    ["salmon in the shallows", [494, 655], [811, 683]],
    ["a golden maple by the water", [326, 435], [567, 647]],
    ["asters on the banks", [0, 683], [193, 785]],
    ["a tributary joins", [0, 667], [212, 591]],
    ["huckleberries and rose hips", [134, 764], [1202, 793]],
    ["a beaver lodge", [935, 583], [850, 618]],
    ["fallen leaves on the water", [271, 612], [1243, 637]],
    ["red vine maples", [0, 549], [398, 856]],
    ["a meadow of late flowers", [0, 687], [1159, 814]],
    ["the salmon run", [254, 0], [467, 756]]
  ],
  coast: [
    ["beach grass", [0, 776], [458, 227]],
    ["tide-worn stones", [450, 817], [408, 881]],
    ["sunset clouds", [566, 23], [629, 312]],
    ["firs on the headland", [0, 322], [200, 696]],
    ["a driftwood log", [320, 826], [481, 843]],
    ["wild beach strawberries", [92, 865], [266, 814]],
    ["a tide pool", [705, 882], [787, 911]],
    ["more sea stacks", [499, 306], [1049, 329]],
    ["lupines on the bluff", [0, 750], [239, 784]],
    ["a kelp bed", [393, 600], [491, 639]],
    ["the eastern headland", [0, 287], [1270, 239]],
    ["green sea anemones", [540, 845], [672, 831]],
    ["paintbrush and sea thrift", [16, 764], [311, 782]],
    ["a haul-out rock", [323, 653], [371, 619]],
    ["shells in the sand", [337, 844], [1092, 834]],
    ["breaking surf", [31, 643], [625, 545]],
    ["firs crown the stacks", [295, 264], [1031, 800]],
    ["old driftwood giants", [1039, 881], [607, 784]],
    ["a shimmering sun path", [622, 515], [891, 544]],
    ["salal and sea-cliff ferns", [0, 745], [278, 736]],
    ["a fringe of golden flowers", [0, 757], [138, 747]],
    ["sea caves and arches", [288, 480], [659, 199]],
    ["the living coast", [284, 43], [453, 137]]
  ]
};

// Which of those a puzzle adds. There are more than there are puzzles, so a few puzzles add two.
export const additionsFor = number => {
  const share = n => Math.max(0, Math.floor((n - 5) * 23 / 19));
  return Array.from({ length: share(number) - share(number - 1) }, (_, i) => share(number - 1) + i);
};
export const paintedBy = (art, number) => LANDSCAPE[art][number - 1] ?? additionsFor(number).map(i => ADDITIONS[art][i][0]).join(' and ');
