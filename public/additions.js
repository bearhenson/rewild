// Puzzles 1 to 5 each paint one stage of the landscape, from the far distance forward.
export const LANDSCAPE = {
  alpine: ['the sky', 'the mountains', 'the far trees', 'the alpine meadow', 'the stream and its firs'],
  forest: ['the canopy light', 'the misty trees', 'the mossy floor', 'the stream', 'the great trunks'],
  river: ['the sky', 'the far mountains', 'the wooded hills', 'the green banks', 'the river'],
  coast: ['the evening sky', 'the beach', 'the sea', 'the surf', 'the sea stacks']
};

// Made with the paintings. The 23 things puzzles 6 to 24 add, and where the two pieces of each sit on the 1600 x 1000 canvas:
// first the plants and surroundings, then the animals that follow.
export const ADDITIONS = {
  alpine: [
    ["the first lupines", [221, 612], [489, 753]],
    ["streamside stones", [553, 643], [619, 689]],
    ["a stand of young firs", [8, 455], [1127, 127]],
    ["scarlet paintbrush", [101, 651], [403, 747]],
    ["a second bank of cloud", [780, 0], [411, 683]],
    ["pink heather", [31, 671], [223, 637]],
    ["a snowmelt waterfall", [427, 356], [555, 179]],
    ["a tall old fir", [0, 271], [144, 737]],
    ["white avalanche lilies", [307, 686], [1216, 753]],
    ["mossy boulders", [216, 686], [289, 637]],
    ["beargrass plumes", [19, 657], [226, 703]],
    ["the far fir ridge", [112, 437], [511, 583]],
    ["purple asters", [139, 707], [361, 843]],
    ["a great fir on the east bank", [1115, 218], [1367, 751]],
    ["huckleberry bushes", [111, 687], [1233, 625]],
    ["orange columbine", [0, 696], [449, 811]],
    ["reeds at the water", [593, 634], [740, 737]],
    ["a berry thicket", [379, 756], [202, 757]],
    ["golden summer grasses", [0, 647], [1140, 805]],
    ["a silvered fallen log", [19, 871], [159, 815]],
    ["a lupine hillside", [0, 663], [970, 695]],
    ["a carpet of wildflowers", [0, 689], [428, 751]],
    ["golden evening light", [102, 0], [437, 207]]
  ],
  forest: [
    ["the first sword ferns", [55, 624], [574, 832]],
    ["moss on the great trunks", [192, 0], [358, 679]],
    ["a mossy arch overhead", [0, 120], [522, 59]],
    ["stones in the stream", [582, 646], [617, 732]],
    ["white trillium", [175, 704], [452, 738]],
    ["a nurse log", [1010, 614], [1050, 727]],
    ["hanging moss curtains", [27, 157], [418, 83]],
    ["wood sorrel underfoot", [3, 709], [373, 793]],
    ["an arch from the east", [843, 110], [1035, 62]],
    ["chanterelles and toadstools", [97, 733], [248, 895]],
    ["salmonberry blossoms", [15, 676], [523, 621]],
    ["shafts of morning sun", [353, 0], [427, 315]],
    ["giant ferns by the path", [0, 707], [496, 618]],
    ["skunk cabbage lanterns", [426, 701], [690, 578]],
    ["shelf fungus and lichen", [218, 239], [278, 347]],
    ["a carpet of bunchberry", [0, 752], [143, 673]],
    ["old-growth giants beyond", [55, 0], [1164, 69]],
    ["a huckleberry tangle", [113, 706], [362, 748]],
    ["a little forest fall", [749, 519], [773, 526]],
    ["foamflower and fern gullies", [0, 680], [1155, 827]],
    ["moss over everything", [117, 143], [931, 117]],
    ["wild rhododendron", [0, 644], [164, 653]],
    ["the whole hall alive", [15, 0], [764, 454]]
  ],
  river: [
    ["round river stones", [437, 612], [636, 635]],
    ["streamside rushes", [179, 575], [488, 664]],
    ["yellow monkeyflowers", [46, 627], [291, 688]],
    ["a bigleaf maple", [92, 380], [330, 698]],
    ["a quiet duck pool", [501, 761], [694, 814]],
    ["red-osier dogwood", [27, 650], [1154, 601]],
    ["a leaning snag", [440, 443], [592, 366]],
    ["a riffle of white water", [585, 614], [677, 706]],
    ["spruces along the bend", [0, 266], [779, 165]],
    ["blue camas", [24, 632], [243, 748]],
    ["a drift-log jam", [970, 726], [1097, 705]],
    ["cottonwoods turning gold", [0, 393], [535, 115]],
    ["sword ferns in the shade", [0, 652], [419, 749]],
    ["salmon in the shallows", [519, 664], [810, 683]],
    ["a golden maple by the water", [331, 426], [567, 647]],
    ["asters on the banks", [20, 684], [194, 785]],
    ["a tributary joins", [29, 667], [213, 591]],
    ["huckleberries and rose hips", [131, 765], [1201, 793]],
    ["a beaver lodge", [936, 584], [847, 618]],
    ["fallen leaves on the water", [207, 628], [1243, 637]],
    ["red vine maples", [0, 535], [396, 856]],
    ["a meadow of late flowers", [0, 687], [1159, 814]],
    ["the salmon run", [254, 0], [471, 757]]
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
