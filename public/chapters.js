// Each cast follows the engine's resource order: water, seeds, flowers, sunlight, soil, shelter. The first critter waters dry ground and opens barriers. antic and voice are how it plays and how high it giggles on the title screen.
export const CHAPTERS = [
  { id: 'alpine', number: 'I', title: 'The Alpine Edge', subtitle: 'Where the water begins', ambience: 'alpine.wav',
    note: 'Snow-bright ridgelines. A meadow full of small possibilities. Follow the meltwater as it gathers into a stream.', sound: 'Airy plucks · meadow wind · meltwater',
    critters: [
      { art: 'hare', name: 'Snowshoe hare', plural: 'hares', yarn: '#efe6d6', antic: 'hop', voice: 1.12 },
      { art: 'bluebird', name: 'Bluebird', plural: 'bluebirds', yarn: '#4a9be0', antic: 'fly', voice: 1.25 },
      { art: 'butterfly', name: 'Butterfly', plural: 'butterflies', yarn: '#d0457f', antic: 'fly', voice: 1.35 },
      { art: 'bee', name: 'Bumblebee', plural: 'bees', yarn: '#f7b91c', antic: 'fly', voice: 1.45 },
      { art: 'marmot', name: 'Marmot', plural: 'marmots', yarn: '#9a6a3e', antic: 'roll', voice: 0.92 },
      { art: 'ladybug', name: 'Ladybug', plural: 'ladybugs', yarn: '#d9322c', antic: 'fly', voice: 1.4 }
    ] },
  { id: 'forest', number: 'II', title: 'The Hall of Mosses', subtitle: 'A world beneath the canopy', ambience: 'forest.wav',
    note: 'Rain finds its way through hanging moss and ferns. Old wood shelters new life, and the stream keeps moving.', sound: 'Muted wood · leaf rain · sheltered water',
    critters: [
      { art: 'frog', name: 'Tree frog', plural: 'tree frogs', yarn: '#5fa33c', antic: 'hop', voice: 1.0 },
      { art: 'squirrel', name: 'Squirrel', plural: 'squirrels', yarn: '#b85a26', antic: 'hop', voice: 1.2 },
      { art: 'snail', name: 'Snail', plural: 'snails', yarn: '#8a4a78', antic: 'slink', voice: 1.1 },
      { art: 'slug', name: 'Banana slug', plural: 'banana slugs', yarn: '#f2c230', antic: 'slink', voice: 0.85 },
      { art: 'bear', name: 'Black bear', plural: 'bears', yarn: '#4a4240', antic: 'roll', voice: 0.68 },
      { art: 'jay', name: 'Jay', plural: 'jays', yarn: '#2b62ad', antic: 'fly', voice: 1.15 }
    ] },
  { id: 'river', number: 'III', title: 'The Salmon River', subtitle: 'Every little stream belongs', ambience: 'creek.wav',
    note: 'Cool pools, rounded stones, a shadow beneath the surface. A fishing bear at the bank. The water connects them all.', sound: 'Flowing strings · current · quiet birds',
    critters: [
      { art: 'otter', name: 'Otter', plural: 'otters', yarn: '#8a5c3d', antic: 'swim', voice: 1.0 },
      { art: 'kingfisher', name: 'Kingfisher', plural: 'kingfishers', yarn: '#3d78a6', antic: 'fly', voice: 1.2 },
      { art: 'salmon', name: 'Salmon', plural: 'salmon', yarn: '#e8674f', antic: 'swim', voice: 0.95 },
      { art: 'duckling', name: 'Duckling', plural: 'ducklings', yarn: '#fbd03c', antic: 'hop', voice: 1.4 },
      { art: 'eagle', name: 'Eagle', plural: 'eagles', yarn: '#fffaf0', antic: 'fly', voice: 0.82 },
      { art: 'dragonfly', name: 'Dragonfly', plural: 'dragonflies', yarn: '#1fa08c', antic: 'fly', voice: 1.45 }
    ] },
  { id: 'coast', number: 'IV', title: 'The Wild Pacific', subtitle: 'And at last, the sea', ambience: 'coast.wav',
    note: 'Beyond the driftwood, sea stacks stand in the mist. The tide draws back, revealing a small world in every pool.', sound: 'Long warm tones · gentle surf · coastal wind',
    critters: [
      { art: 'orca', name: 'Orca', plural: 'orcas', yarn: '#3a4048', antic: 'swim', voice: 0.66 },
      { art: 'seal', name: 'Seal', plural: 'seals', yarn: '#a9b4bb', antic: 'swim', voice: 0.85 },
      { art: 'star', name: 'Sea star', plural: 'sea stars', yarn: '#7b4fa3', antic: 'roll', voice: 1.1 },
      { art: 'jelly', name: 'Jellyfish', plural: 'jellyfish', yarn: '#f0a52e', antic: 'float', voice: 1.25 },
      { art: 'crab', name: 'Crab', plural: 'crabs', yarn: '#e4532f', antic: 'roll', voice: 1.05 },
      { art: 'anemone', name: 'Anemone', plural: 'anemones', yarn: '#3fae6a', antic: 'float', voice: 1.3 }
    ] }
];
