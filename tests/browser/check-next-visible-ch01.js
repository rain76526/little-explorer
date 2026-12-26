'use strict';
// Browser check: chapter 1 of the main story (every level, the first and fourth won for real, six window sizes) - the way on after a win can be pressed without scrolling (see tests/helpers/next-visible.js).
process.env.NV_PART = 'story';
process.env.NV_CHAPTERS = 'ch01';
require('../helpers/next-visible.js');
