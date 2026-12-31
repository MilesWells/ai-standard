import { existsSync } from 'node:fs';

export default {
  rules: {
    'component-has-stories': {
      meta: {
        type: 'suggestion',
        docs: { description: 'Each component file has a sibling .stories.tsx that renders and tests it.' },
        messages: { missing: 'Add {{stories}} beside this component, with a story for each state it shows.' },
        schema: [],
      },
      create(context) {
        const stories = context.filename.replace(/\.tsx$/, '.stories.tsx');
        return {
          Program(program) {
            if (!existsSync(stories))
              context.report({
                node: program,
                messageId: 'missing',
                data: { stories: stories.slice(stories.lastIndexOf('/') + 1) },
              });
          },
        };
      },
    },
  },
};
