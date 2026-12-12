'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TEMPLATES = path.join(__dirname, '..', '..', 'templates');
const DESIGN_CSS_UNSAFE = /[;{}<>]/;
const DESIGN_REFERENCE = /^\{([A-Za-z0-9_.-]+)\}$/;
const DESIGN_COLOR = /^#[0-9a-f]{3,8}$/i;
const DESIGN_DIMENSION = /^-?\d*\.?\d+(?:px|rem|em|%|pt|vh|vw|ch)$/i;
const TYPOGRAPHY_FIELDS = new Set(['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'fontFeature', 'fontVariation']);
/** Marker comment form per region: HTML in the token table, CSS inside the vars `<style>` (an HTML comment there breaks the `:root` selector). */
const DESIGN_REGIONS = { tokens: (edge) => `<!-- asd:tokens:${edge} -->`, vars: (edge) => `/* asd:vars:${edge} */` };

function fail(message) {
  throw new Error(message);
}

/** Token-reference `Type` chip for one leaf: reference, color, dimension, else typography (font family, weight, line height and other typographic scalars). */
function designTokenType(leaf) {
  if (DESIGN_REFERENCE.test(leaf.value)) return 'reference';
  if (DESIGN_COLOR.test(leaf.value)) return 'color';
  if (leaf.path.startsWith('typography.')) return 'typography';
  return DESIGN_DIMENSION.test(leaf.value) ? 'dimension' : 'typography';
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function designVarName(tokenPath) {
  return `--${tokenPath.replace(/\./g, '-')}`;
}

function designCssValue(leaf, reference, file) {
  const value = reference ? `var(${designVarName(reference)})` : leaf.value;
  if (DESIGN_CSS_UNSAFE.test(value)) fail(`${file}:${leaf.line}: value of ${leaf.path} holds a character unsafe in a CSS declaration`);
  return value;
}

function designCssDeclarations(leaves, file) {
  const names = new Set(leaves.map((leaf) => designVarName(leaf.path)));
  const styles = new Map();
  for (const { path, segments } of leaves) {
    if (segments[0] !== 'typography' || segments.length < 3) continue;
    for (let depth = 2; depth < segments.length - 1; depth += 1) {
      styles.set(JSON.stringify(segments.slice(0, depth)), null);
    }
    const field = segments.at(-1);
    if (!TYPOGRAPHY_FIELDS.has(field)) continue;
    const style = JSON.stringify(segments.slice(0, -1));
    if (!styles.has(style)) styles.set(style, []);
    styles.get(style)?.push({ field, path });
  }
  return leaves.flatMap((leaf) => {
    const reference = DESIGN_REFERENCE.exec(leaf.value)?.[1];
    const [category, , property] = leaf.segments;
    const componentTypography = category === 'components' && leaf.segments.length === 3 && property === 'typography';
    if (!componentTypography || !reference) {
      return `  ${designVarName(leaf.path)}: ${designCssValue(leaf, reference, file)};`;
    }
    const fields = styles.get(JSON.stringify(reference.split('.')));
    if (!fields) fail(`${file}:${leaf.line}: ${leaf.path} must reference a named typography style, found {${reference}}`);
    return fields.map(({ field, path }) => {
      const name = designVarName(`${leaf.path}.${field}`);
      if (names.has(name)) fail(`${file}:${leaf.line}: duplicate definition of ${name} from ${leaf.path}`);
      names.add(name);
      return `  ${name}: var(${designVarName(path)});`;
    });
  });
}

/** Text with the content between the `marker` start/end comments replaced by `content`; the markers must each appear exactly once, start first. */
function replaceMarkedRegion(html, marker, content, eol, file) {
  const start = marker('start');
  const end = marker('end');
  const from = html.indexOf(start);
  const to = html.indexOf(end);
  if (from === -1 || to === -1 || to < from || html.indexOf(start, from + 1) !== -1 || html.indexOf(end, to + 1) !== -1) fail(`${file}: needs exactly one ${start} ... ${end} marker pair`);
  return `${html.slice(0, from + start.length)}${eol}${content}${eol}${html.slice(to)}`;
}

/** Rebuild token rows from DESIGN.md and retain the inline variable mode for legacy previews. */
function designTokensCommand(flags, designLeaves) {
  if (typeof flags.design !== 'string' || typeof flags.html !== 'string') fail('--design <DESIGN.md> and --html <design-system.html> required');
  const leaves = htmlDesignLeaves(flags.design, designLeaves);
  const html = fs.readFileSync(flags.html, 'utf8');
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  const rows = leaves.map((leaf) => `      <tr><td><code>${escapeHtml(leaf.path)}</code></td><td>${escapeHtml(leaf.value)}</td><td><span class="chip area">${designTokenType(leaf)}</span></td></tr>`);
  const declarations = designCssDeclarations(leaves, flags.design);
  const withRows = replaceMarkedRegion(html, DESIGN_REGIONS.tokens, rows.join(eol), eol, flags.html);
  const rebuilt = flags.shared ? withRows : replaceMarkedRegion(withRows, DESIGN_REGIONS.vars, [':root {', ...declarations, '}'].join(eol), eol, flags.html);
  fs.writeFileSync(flags.html, rebuilt, 'utf8');
  return { tokens: leaves.length };
}

const HTML_ASSETS = ['tokens', 'styles'];
const HTML_RAW_TEXT = new Set(['script', 'style', 'title', 'textarea', 'xmp', 'iframe', 'noembed', 'noframes']);
const HTML_HEAD_ELEMENTS = new Set(['base', 'basefont', 'bgsound', 'link', 'meta', 'title', 'style', 'script', 'template', 'noscript', 'noframes']);
const HTML_PRESENTATION_ATTRS = /^(?:style|bgcolor|background|align|valign|border|cellpadding|cellspacing|face|color)$/;
// SVG 2 presentation properties. Geometry attributes such as d, x and viewBox describe shape.
const SVG_PRESENTATION_ATTRS = new Set([
  'alignment-baseline', 'baseline-shift', 'clip', 'clip-path', 'clip-rule', 'color-interpolation',
  'color-interpolation-filters', 'color-rendering', 'cursor', 'direction', 'display', 'dominant-baseline',
  'fill-opacity', 'fill-rule', 'filter', 'flood-color', 'flood-opacity', 'font-family', 'font-size',
  'font-size-adjust', 'font-stretch', 'font-style', 'font-variant', 'font-weight', 'glyph-orientation-horizontal',
  'glyph-orientation-vertical', 'image-rendering', 'letter-spacing', 'lighting-color', 'marker-end', 'marker-mid',
  'marker-start', 'mask', 'mask-type', 'opacity', 'overflow', 'paint-order', 'pointer-events', 'shape-rendering',
  'stop-color', 'stop-opacity', 'stroke', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap',
  'stroke-linejoin', 'stroke-miterlimit', 'stroke-opacity', 'stroke-width', 'text-anchor', 'text-decoration',
  'text-overflow', 'text-rendering', 'transform', 'transform-origin', 'gradienttransform', 'patterntransform',
  'unicode-bidi', 'vector-effect', 'visibility', 'white-space', 'word-spacing', 'writing-mode',
]);
const SVG_ANIMATION_ELEMENTS = new Set(['animate', 'animatecolor', 'animatemotion', 'animatetransform', 'set', 'discard']);
const CSS_NAME = /(?:[\w-]|[^\x00-\x7f]|\\(?:[\da-f]{1,6}(?:\r\n|[\t\n\f\r ])?|[^\n\r\f\da-f]))+/iy;

function htmlDesignLeaves(file, designLeaves) {
  const leaves = designLeaves(fs.readFileSync(file, 'utf8'), file).filter((leaf) => leaf.path.includes('.'));
  if (!leaves.length) fail(`${file}: front matter holds no tokens`);
  return leaves;
}

/** Source-controlled HTML uses ordinary tags and attributes. Keep comments and raw text out of link and style detection. */
function htmlAssetLinks(source, file, linkedOnly) {
  if (linkedOnly && !/data-asd-asset/i.test(source)) return [];
  const links = [];
  let requiresAssets = !linkedOnly;
  let issue;
  const report = (message) => {
    if (requiresAssets) fail(`${file}: ${message}`);
    issue ??= message;
  };
  let head = 'before';
  let templates = 0;
  let noscripts = 0;
  let svg = 0;
  let scanned = 0;
  const tag = /<(\/?)([a-z][\w:.-]*)(?=[\t\n\f\r />])/iy;
  const attr = /([^\t\n\f\r "'<>/=]+)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r "'=<>`]+)))?/y;
  const tagEnd = /[\t\n\f\r ]*\/?>/y;
  const spaces = /[\t\n\f\r ]*/y;
  tags: for (let start = source.indexOf('<'); start !== -1; start = source.indexOf('<', start + 1)) {
    if (!templates && !noscripts && source.slice(scanned, start).trim()) head = 'closed';
    scanned = start + 1;
    if (source.startsWith('<!--', start)) {
      const end = source.indexOf('-->', start + 4);
      if (end < 0) {
        report('unterminated HTML comment');
        break;
      }
      start = end + 2;
      scanned = end + 3;
      continue;
    }
    if (source[start + 1] === '!' || source[start + 1] === '?') {
      const declaration = /^<!doctype[\t\n\f\r ]+html(?:[\t\n\f\r ][^<>]*)?>/i.exec(source.slice(start));
      if (declaration) {
        start += declaration[0].length - 1;
        scanned = start + 1;
      } else {
        report(`unsupported HTML declaration at offset ${start}`);
      }
      continue;
    }
    tag.lastIndex = start;
    const opening = tag.exec(source);
    if (!opening) continue;
    const name = opening[2].toLowerCase();
    const attrs = new Map();
    let cursor = tag.lastIndex;
    for (;;) {
      tagEnd.lastIndex = cursor;
      if (tagEnd.test(source)) { cursor = tagEnd.lastIndex; break; }
      spaces.lastIndex = cursor;
      spaces.test(source);
      attr.lastIndex = spaces.lastIndex;
      const found = attr.exec(source);
      if (!found || attr.lastIndex <= cursor) {
        report(`unsupported attribute syntax in <${name}> at offset ${cursor}`);
        start = cursor;
        continue tags;
      }
      const key = found[1].toLowerCase();
      if (name === 'link' && !opening[1] && key === 'data-asd-asset') {
        requiresAssets = true;
        if (issue) report(issue);
      }
      if (attrs.has(key)) report(`duplicate ${key} attribute on <${name}>`);
      attrs.set(key, found[2] ?? found[3] ?? found[4] ?? '');
      cursor = attr.lastIndex;
    }
    const closing = Boolean(opening[1]);
    const selfClosing = source[cursor - 2] === '/';
    if (!templates && !noscripts) {
      if (name === 'head' && !closing && head === 'before') head = 'open';
      else if ((head === 'before' && name !== 'html') || (head === 'open' && !HTML_HEAD_ELEMENTS.has(name))) head = 'closed';
    }
    if (name === 'template') templates = Math.max(0, templates + (closing ? -1 : 1));
    if (name === 'noscript') noscripts = Math.max(0, noscripts + (closing ? -1 : 1));
    if (name === 'svg' && (closing || !selfClosing)) svg = Math.max(0, svg + (closing ? -1 : 1));
    if (!closing) {
      if (['style', 'base', 'plaintext'].includes(name)) report(`<${name}> is outside the shared stylesheet contract`);
      for (const key of attrs.keys()) {
        if (HTML_PRESENTATION_ATTRS.test(key) || ((svg || name === 'svg') && (SVG_PRESENTATION_ATTRS.has(key) || (key === 'fill' && !SVG_ANIMATION_ELEMENTS.has(name))))) {
          report(`inline presentation attribute ${key} on <${name}>`);
        }
      }
      if (name === 'link') {
        const rel = (attrs.get('rel') ?? '').toLowerCase();
        const decodedRel = rel.replace(/&#(?:x([0-9a-f]+)|(\d+));?/gi, (_, hex, dec) => String.fromCharCode(hex ? parseInt(hex, 16) : Number(dec)));
        if (attrs.has('data-asd-asset') || /(?:^|\s)stylesheet(?:$|\s)/.test(decodedRel) || rel.includes('&')) {
          if (head !== 'open' || templates || noscripts || svg) report('stylesheet link must be active in the document head');
          if (rel !== 'stylesheet' || attrs.size !== 3 || !attrs.has('href') || !attrs.has('data-asd-asset')) report('unexpected stylesheet link or link attributes');
          links.push({ key: attrs.get('data-asd-asset'), href: attrs.get('href'), start, end: cursor });
        }
      }
      if (name === 'plaintext') break;
      if (HTML_RAW_TEXT.has(name)) {
        const close = new RegExp(`</${name}[\\t\\n\\f\\r ]*>`, 'ig');
        close.lastIndex = cursor;
        if (!close.test(source)) {
          report(`unclosed <${name}>`);
          break;
        }
        cursor = close.lastIndex;
      }
    }
    start = cursor - 1;
    scanned = cursor;
  }
  if (!requiresAssets) return [];
  if (links.length !== HTML_ASSETS.length || links.some(({ key }, i) => key !== HTML_ASSETS[i])) {
    fail(`${file}: expected exactly one tokens link followed by one styles link`);
  }
  return links;
}

function cssIdentifier(text) {
  return text.replace(/\\(?:([\da-f]{1,6})(?:\r\n|[\t\n\f\r ])?|([^\r\n\f]))/gi, (_, hex, char) => {
    if (!hex) return char;
    const code = parseInt(hex, 16);
    return code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? '\ufffd' : String.fromCodePoint(code);
  });
}

/** Tokenize strings, comments and CSS names so escaped names and nested var() fallbacks are checked too. */
function cssAssetTokens(source, file) {
  const parts = [];
  const next = /[\t\n\f\r ]+|\/\*[\s\S]*?\*\/|"(?:[^"\\\r\n\f]|\\(?:\r\n|[\s\S]))*"|'(?:[^'\\\r\n\f]|\\(?:\r\n|[\s\S]))*'/y;
  for (let i = 0; i < source.length;) {
    next.lastIndex = i;
    const matched = next.exec(source);
    if (matched) {
      if (/^["']/.test(matched[0])) parts.push({ text: matched[0], index: i });
      i = next.lastIndex;
      continue;
    }
    if (source.startsWith('/*', i) || /["'\u0000]/.test(source[i])) fail(`${file}: unsupported CSS token at offset ${i}`);
    CSS_NAME.lastIndex = i;
    const name = CSS_NAME.exec(source);
    parts.push({ text: name ? cssIdentifier(name[0]) : source[i], index: i });
    i = name ? CSS_NAME.lastIndex : i + 1;
  }
  return parts;
}

/** Find declarations and var() references, including nested fallback references. Asset sources use ordinary balanced CSS blocks. */
function analyzeHtmlCss(source, file, tokens) {
  const parts = cssAssetTokens(source, file);
  const references = new Set();
  const definitions = new Map();
  const blocks = [];
  let statement = 0;
  let depth = 0;
  for (const [i, { text, index }] of parts.entries()) {
    const next = parts[i + 1]?.text;
    if (text === '@' && ['import', 'property'].includes(next?.toLowerCase())) fail(`${file}: @${next} is outside the shared stylesheet contract`);
    if (text.toLowerCase() === 'var' && next === '(') {
      const name = parts[i + 2]?.text;
      if (!name?.startsWith('--') || name.length < 3 || ![',', ')'].includes(parts[i + 3]?.text)) fail(`${file}: invalid var() at offset ${index}`);
      references.add(name);
    }
    if (text === '(' || text === '[') depth += 1;
    if (text === ')' || text === ']') depth -= 1;
    if (depth < 0) fail(`${file}: unbalanced CSS at offset ${index}`);
    if (depth || (text !== '{' && text !== '}' && text !== ';')) continue;
    const name = parts[statement]?.text;
    const declaration = statement < i && /^(?:--.+|[\w-]+)$/.test(name) && parts[statement + 1]?.text === ':';
    const customProperty = declaration && name.startsWith('--');
    if (customProperty && !tokens) fail(`${file}: ${name} must be defined in the shared token stylesheet`);
    if (text === '{') {
      if (customProperty) fail(`${file}: unsupported brace value for ${name} at offset ${index}`);
      const header = parts.slice(statement, i);
      const selector = header.map((part) => part.text).join('');
      if (selector.toLowerCase() === ':root' && header.length === 2) {
        const separator = source.slice(header[0].index + 1, header[1].index);
        blocks.push(/^(?:\/\*[\s\S]*?\*\/)*$/.test(separator) ? ':root' : source.slice(header[0].index, index).trim());
      } else {
        blocks.push(selector);
      }
      statement = i + 1;
      continue;
    }
    if (tokens && declaration && !customProperty) fail(`${file}: ${name} belongs in the shared styles stylesheet`);
    if (customProperty) {
      if (blocks.at(-1) !== ':root') fail(`${file}: ${name} must be defined on :root at offset ${parts[statement].index}`);
      const scope = blocks.slice(0, -1).join(' ');
      if (!definitions.has(scope)) definitions.set(scope, new Map());
      const scoped = definitions.get(scope);
      if (scoped.has(name)) fail(`${file}: duplicate definition of ${name} in ${scope || ':root'}`);
      const aliases = new Set();
      for (let j = statement + 2; j < i; j += 1) {
        if (parts[j].text.toLowerCase() === 'var' && parts[j + 1]?.text === '(') aliases.add(parts[j + 2].text);
      }
      scoped.set(name, aliases);
    }
    statement = i + 1;
    if (text === '}' && blocks.pop() === undefined) fail(`${file}: unbalanced CSS at offset ${index}`);
  }
  if (depth || blocks.length) fail(`${file}: unclosed CSS block or function`);
  return { references, definitions };
}

function validateHtmlCss(tokens, styles, files) {
  const design = analyzeHtmlCss(tokens, files.tokens, true);
  const layout = analyzeHtmlCss(styles, files.styles, false);
  const base = design.definitions.get('') ?? new Map();
  for (const [file, references] of [[files.tokens, design.references], [files.styles, layout.references]]) {
    for (const name of references) if (!base.has(name)) fail(`${file}: undefined token ${name} in ${files.tokens}`);
  }
  for (const [scope, overrides] of design.definitions) {
    const declarations = new Map([...base, ...overrides]);
    const visited = new Set();
    const active = new Set();
    const visit = (name) => {
      if (active.has(name)) fail(`${files.tokens}: cyclic token ${name} in ${scope || ':root'}`);
      if (visited.has(name)) return;
      active.add(name);
      for (const alias of declarations.get(name)) visit(alias);
      active.delete(name);
      visited.add(name);
    };
    for (const name of declarations.keys()) visit(name);
  }
}

function htmlStylesheetHref(file, asset) {
  return path.relative(path.dirname(file), asset).split(path.sep).map(encodeURIComponent).join('/');
}

function htmlAssetFiles(directory) {
  return Object.fromEntries(HTML_ASSETS.map((key) => [key, path.join(directory, `${key}.css`)]));
}

function regularAssetSource(file) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat?.isFile()) fail(`${file}: expected a regular asset file`);
  return fs.readFileSync(file, 'utf8');
}

/** Match a moved sprint directory as well as the active layout. */
function htmlScope(root, sprint) {
  if (!sprint) return { root: path.join(root, 'docs'), files: htmlAssetFiles(path.join(root, 'docs', 'ux', 'html-assets')) };
  const directory = path.resolve(sprint);
  const relative = path.relative(root, directory).split(path.sep).join('/');
  if (!/^\.asd\/sprints\/(?:archived\/)?\d{3}-[a-z\d-]+$/.test(relative)) fail(`${sprint}: expected a sprint directory under .asd/sprints`);
  const assets = path.join(directory, 'design', 'mockups', 'html-assets');
  return { root: directory, files: htmlAssetFiles(assets), tokenDigest: path.join(assets, 'tokens.sha256') };
}

function snapshotTokenDigest(tokens) {
  return crypto.createHash('sha256').update(tokens.replace(/\r\n/g, '\n')).digest('hex');
}

function readSnapshotTokens(scope) {
  const tokens = regularAssetSource(scope.files.tokens);
  if (regularAssetSource(scope.tokenDigest).trim() !== snapshotTokenDigest(tokens)) {
    fail(`${scope.files.tokens}: tokens differ from the prepared snapshot (${scope.tokenDigest})`);
  }
  return tokens;
}

function htmlAssetPages(directory) {
  const entries = fs.existsSync(directory) ? fs.readdirSync(directory, { withFileTypes: true }) : [];
  return entries.sort((a, b) => a.name.localeCompare(b.name, 'en')).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== 'reviews') return htmlAssetPages(file);
    return entry.isFile() && /\.html$/i.test(entry.name) && !/\.dc\.html$/i.test(entry.name) ? [file] : [];
  });
}

function htmlPreviewRules(leaves) {
  const typography = new Map([['fontFamily', 'font-family'], ['fontSize', 'font-size'], ['fontWeight', 'font-weight'], ['lineHeight', 'line-height'], ['letterSpacing', 'letter-spacing']]);
  return leaves.flatMap((leaf) => {
    const names = leaf.path.split('.');
    const property = names[0] === 'colors' ? 'background' : names[0] === 'spacing' ? 'height' : names[0] === 'typography' ? typography.get(names.pop()) : null;
    if (!property) return [];
    return `[data-asd-preview="${names.join('.')}"] { ${property}: var(${designVarName(leaf.path)}); }`;
  });
}

function htmlAssetContent(projectStyles, design, designLeaves, tokenBase = fs.readFileSync(path.join(TEMPLATES, 't_html-tokens.css'), 'utf8')) {
  const leaves = design ? htmlDesignLeaves(design, designLeaves) : [];
  const declarations = designCssDeclarations(leaves, design);
  const tokenEol = tokenBase.includes('\r\n') ? '\r\n' : '\n';
  const styleEol = projectStyles.includes('\r\n') ? '\r\n' : '\n';
  const tokens = replaceMarkedRegion(tokenBase, (side) => `/* asd:product:${side} */`, declarations.length ? [':root {', ...declarations, '}'].join(tokenEol) : '', tokenEol, 'shared tokens');
  const styles = replaceMarkedRegion(projectStyles, (side) => `/* asd:previews:${side} */`, htmlPreviewRules(leaves).join(styleEol), styleEol, 'shared styles');
  return { tokens, styles };
}

function checkAssetParents(root, file) {
  let directory = root;
  for (const part of path.relative(root, path.dirname(file)).split(path.sep).filter(Boolean)) {
    directory = path.join(directory, part);
    const stat = fs.lstatSync(directory, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) fail(`${directory}: expected a regular directory`);
  }
}

/** Keep live assets intact during staging and retain backups if publication cannot be rolled back. */
function writeAssetChanges(contents) {
  const changes = [];
  for (const [file, source] of contents) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (stat && !stat.isFile()) fail(`${file}: expected a regular asset file`);
    const previous = stat ? fs.readFileSync(file) : null;
    const bytes = Buffer.from(source, 'utf8');
    if (!previous?.equals(bytes)) changes.push({ file, bytes, previous, mode: stat?.mode });
  }
  if (!changes.length) return;

  const staging = fs.mkdtempSync(path.join(path.dirname(changes[0].file), '.asd-assets-'));
  const staged = changes.map((change) => {
    const replacement = path.join(staging, path.basename(change.file));
    return { ...change, replacement, backup: `${replacement}.previous` };
  });
  const published = [];
  let failure;
  try {
    for (const { bytes, previous, mode, replacement, backup } of staged) {
      const options = { flag: 'wx', mode };
      fs.writeFileSync(replacement, bytes, options);
      if (previous !== null) fs.writeFileSync(backup, previous, options);
    }
    for (const change of staged) {
      fs.renameSync(change.replacement, change.file);
      published.push(change);
    }
  } catch (error) {
    const failures = [];
    for (const { file, previous, backup } of published.reverse()) {
      try {
        if (previous === null) fs.rmSync(file, { force: true });
        else fs.renameSync(backup, file);
      } catch (rollbackError) {
        failures.push(`${file}: ${rollbackError.message}`);
      }
    }
    if (failures.length) throw new Error(`${error.message}\nAsset rollback failed. Recovery files remain in ${staging}:\n${failures.join('\n')}`, { cause: error });
    failure = error;
  }
  try {
    fs.rmSync(staging, { recursive: true, force: true });
  } catch (error) {
    const message = `${staging}: cannot remove asset staging directory: ${error.message}`;
    if (failure) throw new Error(`${failure.message}\n${message}`, { cause: failure });
    throw new Error(message, { cause: error });
  }
  if (failure) throw failure;
}

function htmlAssetsCommand(flags, root, designLeaves) {
  if (!['prepare', 'bind', 'check'].includes(flags.mode)) fail('html-assets requires --mode prepare|bind|check');
  const scope = htmlScope(root, flags.sprint);
  const project = htmlScope(root);
  const file = flags.html ? path.resolve(flags.html) : null;
  if (flags.sprint && /(?:^|[/\\])archived[/\\]/.test(path.relative(root, scope.root)) && flags.mode !== 'check') fail(`${scope.root}: archived snapshots are read-only`);
  if (flags.design && (!flags.sprint || flags.mode !== 'prepare')) fail('--design requires sprint prepare mode');
  checkAssetParents(root, scope.files.tokens);
  if (file) {
    const relative = path.relative(scope.root, file);
    if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative) || !/\.html$/i.test(file) || /\.dc\.html$/i.test(file)) {
      fail(`${file}: expected an authored HTML file under ${scope.root}`);
    }
    checkAssetParents(root, file);
  }
  if (flags.mode === 'bind' && !file) fail('html-assets bind requires --html <file>');
  if (flags.mode === 'prepare') {
    const existing = HTML_ASSETS.filter((key) => fs.lstatSync(scope.files[key], { throwIfNoEntry: false }));
    if (existing.length === 1) fail(`${scope.root}: incomplete HTML asset pair`);
    if (scope.tokenDigest && !existing.length && fs.lstatSync(scope.tokenDigest, { throwIfNoEntry: false })) fail(`${scope.root}: incomplete HTML asset snapshot`);
    const snapshotBase = scope.tokenDigest && existing.length ? readSnapshotTokens(scope) : undefined;
    if (flags.sprint && existing.length && !flags.design) {
      validateHtmlCss(snapshotBase, regularAssetSource(scope.files.styles), scope.files);
      return { files: scope.files };
    }
    checkAssetParents(root, project.files.tokens);
    const designFile = path.join(project.root, 'ux', 'DESIGN.md');
    const design = flags.design || (fs.existsSync(designFile) ? designFile : null);
    const existingStyles = existing.length ? scope.files.styles : project.files.styles;
    const styles = fs.existsSync(existingStyles) ? regularAssetSource(existingStyles) : fs.readFileSync(path.join(TEMPLATES, 't_html-styles.css'), 'utf8');
    const generated = htmlAssetContent(styles, design, designLeaves, snapshotBase);
    validateHtmlCss(generated.tokens, generated.styles, scope.files);
    fs.mkdirSync(path.dirname(scope.files.tokens), { recursive: true });
    const contents = HTML_ASSETS.map((key) => [scope.files[key], generated[key]]);
    if (scope.tokenDigest && generated.tokens !== snapshotBase) contents.push([scope.tokenDigest, snapshotTokenDigest(generated.tokens) + '\n']);
    writeAssetChanges(contents);
    return { files: scope.files };
  }
  const tokens = scope.tokenDigest ? readSnapshotTokens(scope) : regularAssetSource(scope.files.tokens);
  const styles = regularAssetSource(scope.files.styles);
  validateHtmlCss(tokens, styles, scope.files);
  if (!flags.sprint) {
    const design = path.join(project.root, 'ux', 'DESIGN.md');
    const expected = htmlAssetContent(styles, fs.existsSync(design) ? design : null, designLeaves);
    const stale = tokens.replace(/\r\n/g, '\n') !== expected.tokens.replace(/\r\n/g, '\n') ? scope.files.tokens : styles !== expected.styles ? scope.files.styles : null;
    if (stale) fail(`${stale}: shared asset is out of date; run html-assets --mode prepare`);
  }
  let checked = 0;
  for (const page of file ? [file] : htmlAssetPages(scope.root)) {
    const source = regularAssetSource(page);
    const links = htmlAssetLinks(source, page, !file);
    if (!links.length) continue;
    let rebound = source;
    for (const { key, href, start, end } of links.reverse()) {
      const expected = htmlStylesheetHref(page, scope.files[key]);
      if (flags.mode === 'bind') rebound = `${rebound.slice(0, start)}<link rel="stylesheet" href="${expected}" data-asd-asset="${key}">${rebound.slice(end)}`;
      else if (href !== expected) fail(`${page}: ${key} stylesheet must link to ${expected}, found ${href}`);
    }
    if (source !== rebound) fs.writeFileSync(page, rebound, 'utf8');
    checked += 1;
  }
  return { files: scope.files, checked };
}

module.exports = { designTokensCommand, htmlAssetsCommand };
