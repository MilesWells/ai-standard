const isComponentName = name => /^[A-Z]/.test(name);
const isFunction = node => node?.type === 'ArrowFunctionExpression' || node?.type === 'FunctionExpression';

function componentsIn(statement) {
  const declaration =
    statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration'
      ? statement.declaration
      : statement;
  if (declaration?.type === 'FunctionDeclaration' && declaration.id && isComponentName(declaration.id.name))
    return [declaration.id];
  if (declaration?.type === 'VariableDeclaration')
    return declaration.declarations
      .filter(d => d.id.type === 'Identifier' && isComponentName(d.id.name) && isFunction(d.init))
      .map(d => d.id);
  return [];
}

export default {
  rules: {
    'one-component-per-file': {
      meta: {
        type: 'suggestion',
        docs: { description: 'A .tsx file holds one component, so each component has its own file and stories.' },
        messages: {
          extra:
            '{{name}} is a second component in this file after {{first}}. Move it to its own file with its own stories.',
        },
        schema: [],
      },
      create(context) {
        return {
          Program(program) {
            const [first, ...rest] = program.body.flatMap(componentsIn);
            for (const id of rest)
              context.report({ node: id, messageId: 'extra', data: { name: id.name, first: first.name } });
          },
        };
      },
    },
  },
};
