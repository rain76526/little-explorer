'use strict';
// Browser check: chapter 3 of the main story (every level, the first and fourth won for real, six window sizes) - the way on after a win can be pressed without scrolling (see tests/helpers/next-visible.js).
process.env.NV_PART = 'story';
process.env.NV_CHAPTERS = 'ch03';
require('../helpers/next-visible.js');
