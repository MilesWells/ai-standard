import componentHasStories from './component-has-stories.js';
import noComments from './no-comments.js';
import oneComponentPerFile from './one-component-per-file.js';

export default {
  meta: { name: '@ai-standard/checks' },
  rules: {
    ...noComments.rules,
    ...oneComponentPerFile.rules,
    ...componentHasStories.rules,
  },
};
