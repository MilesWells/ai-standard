const TOOL_DIRECTIVE =
  /^(#\s*(shellcheck\s|noqa\b|type:\s*ignore|pragma:|fmt:|gdlint:|region\b|endregion\b)|#!|--\s*(sqlfluff:|noqa\b))/;

const STRING_PREFIX = /(?<!\w)[rRbBfFuU]{1,2}$/;

const lineNumberAt = (source, index) => source.slice(0, index).split('\n').length;

const endOfLine = (source, index) => {
  const newline = source.indexOf('\n', index);
  return newline === -1 ? source.length : newline;
};

const endOfQuoted = (source, start, quote, { hasEscapes }) => {
  let index = start + quote.length;
  while (index < source.length) {
    if (hasEscapes && source[index] === '\\') index += 2;
    else if (source.startsWith(quote, index)) return index + quote.length;
    else index += 1;
  }
  return source.length;
};

const isFirstOnItsLine = (source, index) => /(^|\n)[ \t]*$/.test(source.slice(0, index));

const isAloneOnItsLines = (source, start, end) =>
  isFirstOnItsLine(source, start) && /^[ \t]*(;|#|\n|$)/.test(source.slice(end));

function findScriptComments(source) {
  const comments = [];
  let index = 0;
  let openBracketCount = 0;
  let isContinuedLine = false;
  while (index < source.length) {
    const character = source[index];
    const quote = ['"""', "'''", '"', "'"].find((candidate) => source.startsWith(candidate, index));
    if (quote) {
      const end = endOfQuoted(source, index, quote, { hasEscapes: true });
      const [prefix] = STRING_PREFIX.exec(source.slice(Math.max(0, index - 3), index)) ?? [''];
      const start = index - prefix.length;
      if (openBracketCount === 0 && !isContinuedLine && isAloneOnItsLines(source, start, end))
        comments.push({ index: start, text: source.slice(start, end) });
      index = end;
      isContinuedLine = false;
      continue;
    }
    if (character === '#') {
      const end = endOfLine(source, index);
      comments.push({ index, text: source.slice(index, end) });
      index = end;
      continue;
    }
    if ('([{'.includes(character)) openBracketCount += 1;
    if (')]}'.includes(character)) openBracketCount -= 1;
    if (source.startsWith('\\\n', index)) {
      isContinuedLine = true;
      index += 2;
      continue;
    }
    if (character.trim() !== '') isContinuedLine = false;
    index += 1;
  }
  return comments;
}

const HEREDOC_START = /^<<(-?)[ \t]*(["']?)([A-Za-z_]\w*)\2/;

function findShellComments(source) {
  const comments = [];
  const contexts = [{ kind: 'command', openParenCount: 0 }];
  const pendingHeredocs = [];
  let index = 0;

  const skipHeredocs = () => {
    for (const { delimiter, stripsTabs } of pendingHeredocs.splice(0)) {
      while (index < source.length) {
        const end = endOfLine(source, index);
        const line = source.slice(index, end);
        index = end + 1;
        if ((stripsTabs ? line.replace(/^\t+/, '') : line) === delimiter) break;
      }
    }
  };

  while (index < source.length) {
    const context = contexts.at(-1);
    const character = source[index];
    if (character === '\\') {
      index += 2;
      continue;
    }
    if (source.startsWith('${', index)) {
      contexts.push({ kind: 'expansion' });
      index += 2;
      continue;
    }
    if (source.startsWith('$(', index)) {
      contexts.push({ kind: 'command', openParenCount: 0 });
      index += 2;
      continue;
    }
    if (character === '"') {
      if (context.kind === 'string') contexts.pop();
      else contexts.push({ kind: 'string' });
      index += 1;
      continue;
    }
    if (context.kind === 'string') {
      index += 1;
      continue;
    }
    if (character === "'") {
      index = endOfQuoted(source, index, "'", { hasEscapes: source[index - 1] === '$' });
      continue;
    }
    if (context.kind === 'expansion') {
      if (character === '}') contexts.pop();
      index += 1;
      continue;
    }
    if (character === '#' && /(^|[\s;&|()])$/.test(source.slice(Math.max(0, index - 1), index))) {
      const end = endOfLine(source, index);
      comments.push({ index, text: source.slice(index, end) });
      index = end;
      continue;
    }
    if (source.startsWith('<<<', index)) {
      index += 3;
      continue;
    }
    const heredoc = HEREDOC_START.exec(source.slice(index, index + 200));
    if (heredoc) {
      pendingHeredocs.push({ delimiter: heredoc[3], stripsTabs: heredoc[1] === '-' });
      index += heredoc[0].length;
      continue;
    }
    if (character === '(') context.openParenCount += 1;
    if (character === ')') {
      if (context.openParenCount === 0 && contexts.length > 1) contexts.pop();
      else context.openParenCount = Math.max(0, context.openParenCount - 1);
    }
    index += 1;
    if (character === '\n') skipHeredocs();
  }
  return comments;
}

function findSqlComments(source) {
  const comments = [];
  let index = 0;
  while (index < source.length) {
    if (source[index] === "'" || source[index] === '"') {
      const hasEscapes = /(^|[^\w])[eE]$/.test(source.slice(Math.max(0, index - 2), index));
      index = endOfQuoted(source, index, source[index], { hasEscapes });
      continue;
    }
    const isLineComment = source.startsWith('--', index);
    if (isLineComment || source.startsWith('/*', index)) {
      const end = isLineComment ? endOfLine(source, index) : endOfQuoted(source, index, '*/', { hasEscapes: false });
      comments.push({ index, text: source.slice(index, end) });
      index = end;
      continue;
    }
    index += 1;
  }
  return comments;
}

const FINDERS = {
  gd: findScriptComments,
  py: findScriptComments,
  bash: findShellComments,
  sh: findShellComments,
  zsh: findShellComments,
  sql: findSqlComments,
};

export const CHECKED_EXTENSIONS = Object.keys(FINDERS);

export function findComments(source, extension) {
  return FINDERS[extension](source)
    .filter(({ index, text }) => !(TOOL_DIRECTIVE.test(text) && (!text.startsWith('#!') || index === 0)))
    .map(({ index, text }) => ({ line: lineNumberAt(source, index), text: text.split('\n')[0].trim() }));
}
