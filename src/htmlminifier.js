import { HTMLParser } from './htmlparser.js';
import TokenChain from './tokenchain.js';
import { presets, getPreset, getPresetNames } from './presets.js';

import { LRU, decodeForeignText, describeDependencyFailure, escapeXML, findTagEnd, identity, isThenable, lowercase, uniqueId } from './lib/utils.js';
import { collectUsage } from './lib/unused-css.js';

import {
  RE_CR,
  RE_LEGACY_ENTITIES,
  RE_LINE_BREAK_CR,
  RE_ESCAPE_LT,
  RE_ESCAPE_LT_RAW_TEXT,
  RE_STYLE_END,
  RE_HTML_ENCODING,
  RE_WS_START,
  RE_WS_END,
  RE_WS_ONLY,
  RE_WS_NBSP_END,
  RE_STYLE_ELEMENT,
  formattingElements,
  inlineElementsToKeepWhitespaceAround,
  inlineElementsToKeepWhitespaceWithin,
  inlineElementsTransparent,
  inlineElementsTransparentAfter,
  specialContentElements,
  rawTextElements,
  htmlElements,
  optionalStartTags,
  optionalEndTags,
  topLevelElements,
  compactElements,
  looseElements,
  trailingElements,
  pClosingParents,
  namesForeignMixedCase,
  integrationPointsForeign,
  MISSING_DEPENDENCY
} from './lib/constants.js';

import {
  buildInlineSets,
  defaultInlineSets,
  endsWithWhitespace,
  trimWhitespace,
  collapseWhitespaceAll,
  collapseNoBreakSpaces,
  collapseWhitespace,
  collapseWhitespaceSmart,
  canCollapseWhitespace as defaultCanCollapseWhitespace,
  canTrimWhitespace as defaultCanTrimWhitespace,
  isAllWhitespace
} from './lib/whitespace.js';

import {
  isIgnoredComment,
  isExecutableScript,
  isStyleElement,
  isMetaWithoutEffect,
  normalizeAttr,
  buildAttr,
  deduplicateAttributes,
  replaceContentTypePragma
} from './lib/attributes.js';

import {
  canRemoveParentTag,
  isStartTagMandatory,
  canRemovePrecedingTag,
  canRemoveElement,
  parseRemoveEmptyElementsExcept,
  shouldPreserveEmptyElement
} from './lib/elements.js';

import {
  hasJsonScriptType,
  extractScriptBodies,
  processScript
} from './lib/content.js';

import { processOptions } from './lib/options.js';
import { toFragment, replaceCustomFragments } from './lib/fragments.js';

/** @import { ProcessedOptions } from './lib/options.js' */

/**
 * @typedef {Object} HTMLAttribute
 *  Representation of an attribute from the HTML parser.
 *  Internal counterpart: `HTMLAttribute` in lib/attributes.js—keep in sync.
 *
 * @prop {string} name
 * @prop {string} [value]
 * @prop {string} [quote]
 * @prop {string} [customAssign]
 * @prop {string} [customOpen]
 * @prop {string} [customClose]
 */

/**
 * @typedef {Object} MinifierOptions
 *  Options that control how HTML is minified. All of these are optional
 *  and usually default to a disabled/safe value unless noted.
 *
 * @prop {(tag: string, attrs: HTMLAttribute[], canCollapseWhitespace: (tag: string) => boolean) => boolean} [canCollapseWhitespace]
 *  Predicate that determines whether runs of whitespace inside a given element
 *  can be collapsed (whether its content may be trimmed is up to `canTrimWhitespace`).
 *
 *  Default: Built-in `canCollapseWhitespace` function
 *
 * @prop {((text: string, type?: 'inline' | 'media') => boolean) | null} [canMinifyCSS]
 *  Synchronous predicate that determines whether the built-in `minifyCSS` may
 *  process a given piece of CSS—`type` is `undefined` for `style` elements,
 *  `'inline'` for `style` attributes, and `'media'` for `media` attributes.
 *  Returning false leaves that CSS as if `minifyCSS` were off, including its URLs
 *  and unused rules (within `svg` elements, SVGO still minifies it under `minifySVG`).
 *
 *  Default: `null` (all CSS is minified)
 *
 * @prop {((text: string, inline?: boolean) => boolean) | null} [canMinifyJS]
 *  Synchronous predicate that determines whether the built-in `minifyJS` may
 *  process a given piece of JavaScript—`inline` is true for event handler
 *  attributes. Returning false leaves that JavaScript unminified (`mergeScripts`
 *  still applies).
 *
 *  Default: `null` (all JavaScript is minified)
 *
 * @prop {((text: string) => boolean) | null} [canMinifySVG]
 *  Synchronous predicate that determines whether the built-in `minifySVG` may
 *  pass a given outermost `svg` element, nested ones included, to SVGO. It
 *  receives the element as serialized by the HTML pass (e.g., without comments
 *  under `removeComments`); returning false leaves it as that pass wrote it.
 *
 *  Default: `null` (all SVG is minified)
 *
 * @prop {(tag: string | null, attrs: HTMLAttribute[] | undefined, canTrimWhitespace: (tag: string) => boolean) => boolean} [canTrimWhitespace]
 *  Predicate that determines whether whitespace inside the element may be
 *  trimmed; where not, it stays as written, as in `pre`.
 *
 *  Default: Built-in `canTrimWhitespace` function
 *
 * @prop {number} [cacheCSS]
 *  The maximum number of entries for the CSS minification cache. Higher values
 *  improve performance for inputs with repeated CSS (e.g., batch processing).
 *  - Cache is created on first `minify()` call and persists for the process lifetime
 *  - Cache size is locked after first call—subsequent calls reuse the same cache
 *  - `0` switches the cache off; negative and non-finite values fall back to the default size
 *
 *  Default: `500`
 *
 * @prop {number} [cacheJS]
 *  The maximum number of entries for the JavaScript minification cache. Higher
 *  values improve performance for inputs with repeated JavaScript.
 *  - Cache is created on first `minify()` call and persists for the process lifetime
 *  - Cache size is locked after first call—subsequent calls reuse the same cache
 *  - `0` switches the cache off; negative and non-finite values fall back to the default size
 *
 *  Default: `500`
 *
 * @prop {number} [cacheSVG]
 *  The maximum number of entries for the SVG minification cache. Higher
 *  values improve performance for inputs with repeated SVG content.
 *  - Cache is created on first `minify()` call and persists for the process lifetime
 *  - Cache size is locked after first call—subsequent calls reuse the same cache
 *  - `0` switches the cache off; negative and non-finite values fall back to the default size
 *
 *  Default: `500`
 *
 * @prop {boolean} [caseSensitive]
 *  When true, tag and attribute names are written as in the source rather than in lowercase.
 *  Useful for framework components like `<MyButton>`. HTML names are still read in any case,
 *  so every option applies to them as without it; hooks get names as written.
 *
 *  Default: `false`
 *
 *  @prop {boolean} [collapseAttributeWhitespace]
 *  Collapse multiple whitespace characters within attribute values into a
 *  single space. Also trims leading and trailing whitespace from attribute
 *  values. Applied as an early normalization step before special attribute
 *  handlers (CSS minification, class sorting, etc.) run.
 *
 *  Default: `false`
 *
 * @prop {boolean} [collapseBooleanAttributes]
 *  Collapse boolean attributes to their name only (for example
 *  `disabled="disabled"` → `disabled`).
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#collapse_boolean_attributes
 *
 *  Default: `false`
 *
 * @prop {boolean} [collapseEmptyAttributes]
 *  Collapse attributes with empty values to their name only (for example
 *  `alt=""` → `alt`), which the HTML parser reads the same way.
 *
 *  Default: `false`
 *
 * @prop {boolean} [collapseInlineTagWhitespace]
 *  When false (default) whitespace around `inline` tags is preserved in
 *  more cases. When true, whitespace between inline tags may be collapsed,
 *  except around text-level elements (like `a`, `code`, or `em`); whitespace
 *  next to text is kept as without the option.
 *  Must also enable `collapseWhitespace` to have effect.
 *
 *  Default: `false`
 *
 * @prop {boolean} [collapseNoBreakSpaces]
 *  Remove whitespace next to a no-break space (`U+00A0`), narrow no-break
 *  space (`U+202F`), or figure space (`U+2007`) in text (for example
 *  `a &nbsp; b` → `a&nbsp;b`), which changes how the text renders. Runs of
 *  no-break spaces are kept.
 *  Must also enable `collapseWhitespace` to have effect.
 *
 *  Default: `false`
 *
 * @prop {boolean} [collapseWhitespace]
 *  Collapse multiple whitespace characters into one where allowed. Also
 *  controls trimming behaviour in several code paths.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#collapse_whitespace
 *
 *  Default: `false`
 *
 * @prop {boolean} [conservativeCollapse]
 *  If true, be conservative when collapsing whitespace (preserve more
 *  whitespace in edge cases). Affects collapse algorithms.
 *  Must also enable `collapseWhitespace` to have effect.
 *
 *  Default: `false`
 *
 * @prop {boolean} [continueOnMinifyError]
 *  When set to `false`, minification errors may throw.
 *  By default, the minifier will attempt to recover from minification
 *  errors, or ignore them and preserve the original content.
 *
 *  Default: `true`
 *
 * @prop {boolean} [continueOnParseError]
 *  When true, the parser will attempt to continue on recoverable parse
 *  errors. Otherwise, parsing errors may throw.
 *
 *  Default: `false`
 *
 * @prop {RegExp[]} [customAttrAssign]
 *  Array of regexes used to recognise custom attribute assignment
 *  operators (e.g., `'<div flex?="{{mode != cover}}"></div>'`).
 *  These are concatenated with the built-in assignment patterns.
 *
 *  Default: `[]`
 *
 * @prop {RegExp} [customAttrCollapse]
 *  Regex matching attribute names whose values should be collapsed.
 *  Basically used to remove newlines and excess spaces inside attribute values,
 *  e.g., `/ng-class/`.
 *
 * @prop {[RegExp, RegExp][]} [customAttrSurround]
 *  Array of `[openRegExp, closeRegExp]` pairs used by the parser to
 *  detect custom attribute surround patterns (for non-standard syntaxes,
 *  e.g., `<input {{#if value}}checked="checked"{{/if}}>`).
 *
 * @prop {RegExp[]} [customEventAttributes]
 *  Array of regexes used to detect event handler attributes for `minifyJS`
 *  (e.g., `ng-click`). The default matches standard `on…` event attributes.
 *
 *  Default: `[/^on[a-z]{3,}$/]`
 *
 * @prop {boolean} [strictCustomFragments]
 *  Rejects `ignoreCustomFragments` patterns that risk catastrophic backtracking,
 *  rather than warning about them: those that compound quantifiers or alternation
 *  (`(a+)+`, `(a|b)*`), those that repeat the same unbounded atom twice in a row
 *  (`.*.*`), and those too long or too deeply nested to analyze at all.
 *
 *  Default: `false`
 *
 * @prop {boolean} [decodeEntities]
 *  When true, decodes HTML entities in text and attributes before
 *  processing, and re-encodes ambiguous ampersands when outputting.
 *
 *  Default: `false`
 *
 *
 * @prop {RegExp[]} [ignoreCustomComments]
 *  Comments matching any pattern in this array of regexes will be
 *  preserved when `removeComments` is enabled. The default preserves
 *  “bang” comments and comments starting with `#`.
 *
 *  Default: `[/^!/, /^\s*#/]`
 *
 * @prop {RegExp[]} [ignoreCustomFragments]
 *  Array of regexes used to identify fragments that should be
 *  preserved (for example server templates). These fragments are temporarily
 *  replaced during minification to avoid corrupting template code.
 *  The default preserves ASP/PHP-style tags and XML declarations.
 *
 *  Default: `[/<%[\s\S]*?%>/, /<\?(?:php[\t\n\r ]|=|\$|xml(?:-stylesheet)?(?![\w-])|\s)[\s\S]*?\?>/i]`
 *
 * @prop {boolean} [includeAutoGeneratedTags]
 *  If false, tags marked as auto-generated by the parser will be omitted
 *  from output. Useful to skip injected tags.
 *
 *  Default: `false`
 *
 * @prop {ArrayLike<string>} [inlineCustomElements]
 *  Collection of custom element tag names that should be treated as inline
 *  elements for white-space handling, alongside the built-in inline elements.
 *
 *  Default: `[]`
 *
 * @prop {boolean} [keepClosingSlash]
 *  Keep the trailing slash on void elements and other start tags that carry one, and read it
 *  as closing the element. The default drops the slash and ignores it, as HTML does; in SVG
 *  and MathML a slash closes the element either way.
 *
 *  Default: `false`
 *
 * @prop {(message: unknown) => void} [log]
 *  Logging function used by the minifier for warnings/errors/info.
 *  You can directly provide `console.log`, but `message` may also be an `Error`
 *  object or other non-string value.
 *
 *  Default: `() => {}` (no-op function)
 *
 * @prop {number} [maxInputLength]
 *  The maximum allowed input length. Used as a guard against ReDoS via
 *  pathological inputs. If the input exceeds this length an error is
 *  thrown.
 *
 *  Default: No limit
 *
 * @prop {number} [maxLineLength]
 *  Maximum line length for the output. When set the minifier will wrap
 *  output to the given number of characters where possible, splitting
 *  lines only in tags—between attributes or before a tag’s `>`.
 *
 *  Default: No limit
 *
 * @prop {boolean} [mergeScripts]
 *  When true, consecutive inline `<script>` elements are merged into one.
 *  Only merges compatible scripts (same `type`, matching `async`/`defer`/
 *  `nomodule`/`nonce` attributes). Does not merge external scripts (with `src`).
 *
 *  Default: `false`
 *
 * @prop {boolean | Partial<import("lightningcss").TransformOptions<import("lightningcss").CustomAtRules>> | ((text: string, type?: string) => Promise<string> | string)} [minifyCSS]
 *  When true, enables CSS minification for inline `<style>` tags or
 *  `style` attributes. If an object is provided, it is passed to
 *  [Lightning CSS](https://www.npmjs.com/package/lightningcss)
 *  as transform options. If a function is provided, it will be used to perform
 *  custom CSS minification. If disabled, CSS is not minified.
 *
 *  Default: `false`
 *
 * @prop {boolean | import("terser").MinifyOptions | {engine?: 'terser' | 'swc', [key: string]: any} | ((text: string, inline?: boolean) => Promise<string> | string)} [minifyJS]
 *  When true, enables JS minification for `<script>` contents and
 *  event handler attributes. If an object is provided, it can include:
 *  - `engine`: The minifier to use (`terser` or `swc`). Default: `terser`.
 *  - Engine-specific options (e.g., Terser options if `engine: 'terser'`,
 *    SWC options if `engine: 'swc'`).
 *  If a function is provided, it will be used to perform
 *  custom JS minification. If disabled, JS is not minified.
 *
 *  Default: `false`
 *
 * @prop {boolean} [minifyJSON]
 *  When true, removes whitespace from the content of JSON `<script>` types
 *  (e.g., `application/ld+json`, `importmap`, `speculationrules`), leaving
 *  values as written. Malformed JSON is left as is.
 *
 *  Default: `false`
 *
 * @prop {boolean | string | {site?: string} | ((text: string) => Promise<string> | string)} [minifyURLs]
 *  When true, enables URL rewriting/minification. If an object is provided,
 *  the `site` property sets the base URL for computing relative paths.
 *  If a string is provided, it is treated as an `{ site: string }` options
 *  object. If a function is provided, it will be used to perform custom URL
 *  minification. If disabled, URLs are not minified.
 *
 *  Default: `false`
 *
 * @prop {boolean | Object} [minifySVG]
 *  When true, enables SVG minification using [SVGO](https://github.com/svg/svgo).
 *  Complete SVG subtrees are extracted and optimized as a block, with the SVGO
 *  plugins that assume a standalone SVG file turned off.
 *  If an object is provided, it is passed to SVGO as configuration options; unless
 *  it sets `plugins`, it keeps that plugin set.
 *  If disabled, SVG content is minified using standard HTML rules only.
 *
 *  Default: `false`
 *
 * @prop {boolean} [noNewlinesBeforeTagClose]
 *  When wrapping lines, never split a line in an end tag (e.g., keeps
 *  `</a>` from becoming `</a` and `>` on two lines).
 *
 *  Default: `false`
 *
 * @prop {boolean} [partialMarkup]
 *  When true, treat input as a partial HTML fragment rather than a complete
 *  document. This preserves stray end tags (closing tags without corresponding
 *  opening tags) and prevents auto-closing of unclosed tags at the end of input.
 *  Useful for minifying template fragments, SSI includes, or other partial HTML
 *  that will be combined with other fragments.
 *
 *  Default: `false`
 *
 * @prop {boolean} [preserveLineBreaks]
 *  Preserve a single line break at the start/end of text nodes when
 *  collapsing/trimming whitespace.
 *  Must also enable `collapseWhitespace` to have effect.
 *
 *  Default: `false`
 *
 * @prop {string} [preset]
 *  Name of a preset configuration to use as a base (`conservative` or
 *  `comprehensive`). Explicitly provided options take precedence over
 *  preset values. Unknown preset names are ignored (with a warning).
 *
 *  Default: No preset
 *
 * @prop {boolean} [preventAttributesEscaping]
 *  When true, attribute values will not be HTML-escaped (dangerous for
 *  untrusted input). By default, attributes are escaped.
 *
 *  Default: `false`
 *
 * @prop {string[]} [processScripts]
 *  Array of `type` attribute values for `<script>` elements whose contents
 *  should be processed as HTML
 *  (e.g., `text/ng-template`, `text/x-handlebars-template`, etc.).
 *  When present, the contents of matching script tags are recursively minified,
 *  like normal HTML content.
 *
 *  Default: `[]`
 *
 * @prop {"\"" | "'"} [quoteCharacter]
 *  Preferred quote character for attribute values. If unspecified the
 *  minifier picks the safest quote based on the attribute value.
 *
 *  Default: Auto-detected
 *
 * @prop {boolean} [removeAttributeQuotes]
 *  Remove quotes around attribute values where it is safe to do so.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_attribute_quotes
 *
 *  Default: `false`
 *
 * @prop {boolean} [removeComments]
 *  Remove HTML comments. Comments that match `ignoreCustomComments` will
 *  still be preserved.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_comments
 *
 *  Default: `false`
 *
 *  @prop {boolean} [removeDefaultTypeAttributes]
 *  Remove default `type` attributes from `<style>`/`<link>` (e.g., `type="text/css"`)
 *  and `<script>` (e.g., `type="text/javascript"`) elements.
 *
 *  Default: `false`
 *
 * @prop {boolean | ((attrName: string, tag: string) => boolean)} [removeEmptyAttributes]
 *  If true, removes attributes whose values are empty (some attributes
 *  are excluded by name). Can also be a function to customise which empty
 *  attributes are removed.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_empty_or_blank_attributes
 *
 *  Default: `false`
 *
 * @prop {boolean} [removeEmptyElements]
 *  Remove elements that are empty and safe to remove (for example
 *  `<script />` without `src`), including elements left empty that way.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_empty_elements
 *
 *  Default: `false`
 *
 * @prop {string[]} [removeEmptyElementsExcept]
 *  Specifies empty elements to preserve when `removeEmptyElements` is enabled.
 *  Has no effect unless `removeEmptyElements: true`.
 *
 *  Accepts tag names or HTML-like element specifications:
 *
 *  * Tag name only: `["td", "span"]`—preserves all empty elements of these types
 *  * With valued attributes: `["<i class='test'>"]`—preserves only when attribute values match
 *  * With boolean attributes: `["<input disabled>"]`—preserves only when the
 *    boolean attribute is present
 *  * Mixed: `["<button type='button' disabled>"]`—all specified attributes must match
 *
 *  Attribute matching:
 *
 *  * All specified attributes must be present and match (valued attributes must have exact values)
 *  * Additional attributes on the element are allowed
 *  * Element and attribute names match in any case
 *  * Supports double quotes, single quotes, and unquoted attribute values in specifications
 *
 *  Limitations:
 *
 *  * Self-closing syntax (e.g., `["<span/>"]`) is not supported; use `["span"]` instead
 *  * Definitions containing `>` within quoted attribute values (e.g.,
 *    `["<span title='a>b'>"]`) are not supported
 *
 *  Default: `[]`
 *
 * @prop {boolean} [removeOptionalTags]
 *  Drop optional start/end tags where the HTML specification permits it
 *  (for example `</li>`, optional `<html>` etc.).
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_optional_tags
 *
 *  Default: `false`
 *
 * @prop {boolean} [removeRedundantAttributes]
 *  Remove attributes that are redundant because they match the element’s
 *  default values (for example `<button type="submit">`) or have no effect
 *  (for example `xml:lang`), along with `meta` elements and `rel` keywords
 *  that have no effect.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#remove_redundant_attributes
 *
 *  Default: `false`
 *
 * @prop {boolean} [removeTagWhitespace]
 *  **Note that this will result in invalid HTML!**
 *
 *  When true, extra whitespace between tag name and attributes (or before
 *  the closing bracket) will be removed where possible. Affects output spacing
 *  such as the space used in the short doctype representation.
 *
 *  Default: `false`
 *
 * @prop {boolean | {safelist?: Array<string | RegExp>, scripts?: boolean}} [removeUnusedCSS]
 *  Remove selectors from `style` elements that name an element, class, or ID the
 *  document doesn’t reference, as well as rules that are left without selectors.
 *  Requires `minifyCSS` (removal runs through Lightning CSS) and has no effect on
 *  `style` or `media` attributes.
 *
 *  Element, class, and ID names are collected from the markup and—unless `scripts`
 *  is set to `false`—from inline `script` elements; class names and IDs also from
 *  `data-*` attributes. Names that only ever appear in external scripts cannot
 *  be detected; list those under `safelist` (strings or regular expressions) to
 *  keep them.
 *
 *  Default: `false`
 *
 * @prop {boolean} [selfCloseForeignElements]
 *  When true, writes empty SVG and MathML elements as self-closing tags (for
 *  example `<path d="…"/>` for `<path d="…"></path>`), which HTML reads as the
 *  same element in foreign content; HTML elements, including those in
 *  `foreignObject` and `annotation-xml`, keep their end tags.
 *
 *  Default: `false`
 *
 * @prop {boolean | ((tag: string, attrs: HTMLAttribute[]) => void)} [sortAttributes]
 *  When true, enables sorting of attributes. If a function is provided it
 *  will be used as a custom attribute sorter, which should mutate `attrs`
 *  in-place to the desired order. If disabled, the minifier will attempt to
 *  preserve the order from the input.
 *
 *  Default: `false`
 *
 * @prop {boolean | ((value: string) => string)} [sortClassNames]
 *  When true, enables sorting of class names inside `class` attributes.
 *  If a function is provided, it will be used to transform/sort the class
 *  name string. If disabled, the minifier will attempt to preserve the
 *  class-name order from the input.
 *
 *  Default: `false`
 *
 * @prop {boolean} [trimCustomFragments]
 *  When true, whitespace around ignored custom fragments is removed rather
 *  than collapsed where the minifier removes whitespace anyway (e.g., between
 *  block-level elements). Whitespace in tags, attribute values, CSS, and
 *  JavaScript is kept.
 *
 *  Default: `false`
 *
 * @prop {boolean} [useShortDoctype]
 *  Replace the HTML doctype with the short `<!doctype html>` form.
 *  See also: https://perfectionkills.com/experimenting-with-html-minifier/#use_short_doctype
 *
 *  Default: `false`
 */

// Lazy-load heavy dependencies only when needed

/** @type {Promise<Function> | undefined} */
let lightningCSSPromise;
async function getLightningCSS() {
  if (!lightningCSSPromise) {
    lightningCSSPromise = import('lightningcss').then(m => m.transform);
  }
  return lightningCSSPromise;
}

/** @type {Promise<Function> | undefined} */
let terserPromise;
async function getTerser() {
  if (!terserPromise) {
    terserPromise = import('terser').then(m => m.minify);
  }
  return terserPromise;
}

/**
 * @param {string} label - Minifier name as it should read in the message
 * @param {string} specifier - Package that failed to load
 * @param {unknown} cause - Error the import rejected with
 * @returns {Error} Error marked as an unavailable dependency
 */
function unavailableDependency(label, specifier, cause) {
  const err = new Error(describeDependencyFailure(label, specifier, cause), { cause });
  /** @type {any} */ (err).code = MISSING_DEPENDENCY;
  return err;
}

/** @type {Promise<any> | undefined} */
let swcPromise;
async function getSwc() {
  if (!swcPromise) {
    swcPromise = import('@swc/core')
      .then(m => m.default || m)
      .catch(err => {
        throw unavailableDependency('swc', '@swc/core', err);
      });
  }
  return swcPromise;
}

/** @type {Promise<Function> | undefined} */
let svgoPromise;
async function getSvgo() {
  if (!svgoPromise) {
    svgoPromise = import('svgo').then(m => m.optimize);
  }
  return svgoPromise;
}

/** @type {Promise<Function> | undefined} */
let decodeHTMLPromise;
/** @type {((text: string) => string) | undefined} The resolved `decodeHTML`, once the lazy import above has settled */
let decodeHTMLFn;
async function getDecodeHTML() {
  if (!decodeHTMLPromise) {
    decodeHTMLPromise = import('entities').then(m => (decodeHTMLFn = m.decodeHTML));
  }
  return decodeHTMLPromise;
}

// Minification caches (initialized on first use with configurable sizes)
/** @type {LRU | null} */
let cssMinifyCache = null;
/** @type {LRU | null} */
let jsMinifyCache = null;
/** @type {LRU | null} */
let svgMinifyCache = null;

/**
 * @typedef {Object} CacheStats
 *  Hit/miss statistics and current occupancy for a single minification cache.
 *
 * @prop {number} gets Number of lookups attempted against the cache.
 * @prop {number} hits Number of lookups that found a cached entry.
 * @prop {number} size Number of entries currently held in the cache.
 * @prop {number} limit Maximum number of entries the cache can hold.
 */

/**
 * @param {LRU | null} cache
 * @returns {CacheStats}
 */
const cacheStatsOrEmpty = (cache) => cache ? cache.stats() : { gets: 0, hits: 0, size: 0, limit: 0 };

// Patterns for script merging
const RE_SCRIPT_ATTRS = /([^\s=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
const RE_SCRIPT_OPEN = /<script(?=[\s>])/gi; // Finds tag start; use `findTagEnd()` for the actual closing `>`
const RE_SCRIPT_CLOSE = /<\/script\s*>/gi;
const RE_MATH_TAG = /<(\/?)math(?=[\s/>])/gi;
const SCRIPT_BOOL_ATTRS = new Set(['async', 'defer', 'nomodule']);
const DEFAULT_JS_TYPES = new Set(['', 'text/javascript', 'application/javascript']);

// Patterns for buffer scanning
const RE_START_TAG = /^<[^/!]/;
const RE_UNQUOTED_VALUE_END = /=[^\s"'=<>`]+$/;
const RE_START_TAG_NAME = /^<([^\s/>]+)/;
const RE_LEADING_WHITESPACE = /^[ \t\n\r\f]/;
const RE_ASCII_WHITESPACE = /[ \t\n\r\f]/;
const RE_END_TAG = /^<\//;
const RE_WHITESPACE_ONLY = /^\s+$/;
const RE_TABS = /\t/g;
const RE_TRAILING_WHITESPACE = /\s$/;
const RE_LINE_BREAK_BLANKS_END = /(?:\r\n?|\n)[ \t\f]*$/;
const RE_BLANKS_LINE_BREAK_START = /^[ \t\f]*(?:\r\n?|\n)/;
const RE_BLANKS_START = /^[ \t\f]+/;
const RE_BLANKS_ONLY = /^[ \t\f]+$/;

// Patterns for `htmlmin:ignore` block content analysis
const RE_HTML_COMMENT_START = /^\s*<!--/;
const RE_CLOSING_TAG_START = /^\s*<\/([a-zA-Z][\w:-]*)/;
const RE_FIRST_HTML_TAG = /^\s*<([a-zA-Z][\w:-]*)/;
const RE_HTML_TAG_AT = /<(\/?[a-zA-Z][\w:-]*)/y;

// Name of the last tag in `content` (prefixed with `/` for an end tag), scanned backward
// from each `<`, as a greedy `[\s\S]*<…` regex backtracks quadratically on tagless content
/**
 * @param {string} content
 * @returns {string | undefined}
 */
function findLastHtmlTag(content) {
  for (let i = content.lastIndexOf('<'); i !== -1; i = i ? content.lastIndexOf('<', i - 1) : -1) {
    RE_HTML_TAG_AT.lastIndex = i;
    const match = RE_HTML_TAG_AT.exec(content);
    if (match) return match[1];
  }
  return undefined;
}


// Probe for SVG/MathML elements—when the input has none (the common case),
// the per-tag foreign-content machinery can be skipped entirely
const RE_FOREIGN_ELEMENT_PROBE = /<(?:svg|math)[\s/>]/i;

// A name in foreign content as the HTML parser reads it
/** @param {string} name */
function nameForeign(name) {
  const nameLower = name.toLowerCase();
  return namesForeignMixedCase.get(nameLower) ?? nameLower;
}

/**
 * Merge consecutive inline script tags into one.
 * Only merges scripts that are compatible:
 * - Both inline (no `src` attribute)
 * - Same `type` (or both default JavaScript)
 * - No conflicting attributes (`async`, `defer`, `nomodule`, different `nonce`)
 *
 * Uses a scanner rather than a regex to locate script boundaries, so literal
 * `</script>` strings inside script content are handled correctly per the HTML
 * spec (raw text ends at the first `</script>`).
 *
 * Single forward pass: Each script absorbs all directly following compatible
 * scripts, and the output is assembled from segments—this avoids rebuilding
 * the full string and restarting the scan after every merge (O(n²) on inputs
 * with many merges). Merges can’t cascade backwards: compatibility depends
 * only on the attributes of the first script in a chain, which merging
 * preserves, so one pass finds every merge the iterated rescan found.
 *
 * @param {string} html
 * @param {boolean} [hasMathML] - Whether the HTML holds MathML, whose `script` elements stay apart
 * @returns {string} HTML with consecutive scripts merged
 */
function mergeConsecutiveScripts(html, hasMathML = false) {
  const parseAttrs = (/** @type {string} */ attrStr) => {
    /** @type {Record<string, string>} */
    const attrs = {};
    RE_SCRIPT_ATTRS.lastIndex = 0;
    let m;
    while ((m = RE_SCRIPT_ATTRS.exec(attrStr)) !== null) {
      const name = (m[1] ?? '').toLowerCase();
      const value = m[2] ?? m[3] ?? m[4] ?? '';
      attrs[name] = value;
    }
    return attrs;
  };

  // In MathML, a `script` neither runs nor is hidden, so its text is shown as it is;
  // scripts are visited in order, so the MathML tags before each are counted once
  let mathDepth = 0;
  let mathPos = 0;
  const insideMath = (/** @type {number} */ index) => {
    if (!hasMathML) return false;
    RE_MATH_TAG.lastIndex = mathPos;
    let tag;
    while ((tag = RE_MATH_TAG.exec(html)) !== null && tag.index < index) {
      mathDepth = tag[1] ? Math.max(0, mathDepth - 1) : mathDepth + 1;
      mathPos = RE_MATH_TAG.lastIndex;
    }
    return mathDepth > 0;
  };

  /** @type {string[]} */
  const segments = [];
  let consumedPos = 0; // Start of the input region not yet copied to `segments`

  RE_SCRIPT_OPEN.lastIndex = 0;
  let m1;

  while ((m1 = RE_SCRIPT_OPEN.exec(html)) !== null) {
    // `findTagEnd` skips quoted attribute values to find the real closing `>`
    const tagEnd1 = findTagEnd(html, m1.index + 7);
    if (tagEnd1 === -1) break;

    const attrs1Str = html.slice(m1.index + 7, tagEnd1);

    // Find end of this script’s content (first `</script>`—per HTML spec, raw text ends here)
    RE_SCRIPT_CLOSE.lastIndex = tagEnd1 + 1;
    const close1 = RE_SCRIPT_CLOSE.exec(html);
    if (!close1) break;

    let mergedContent = html.slice(tagEnd1 + 1, close1.index);
    let afterClose = close1.index + close1[0].length;

    const a1 = parseAttrs(attrs1Str);
    // `src` (external) and non-default types (modules, JSON, etc.) must not be merged:
    // module scripts have per-script lexical scope, and non-JS content (e.g., JSON)
    // is not concatenable; even identical non-JS types are incompatible
    const mergeable = !('src' in a1) && DEFAULT_JS_TYPES.has((a1.type || '').toLowerCase());
    let mergedAny = false;
    // Whitespace between the scripts, which may separate text around them
    let gap = '';

    // Absorb all directly following compatible scripts
    while (mergeable) {
      let i = afterClose;
      while (i < html.length && (html[i] === ' ' || html[i] === '\t' || html[i] === '\n' || html[i] === '\r' || html[i] === '\f')) i++;
      const gapNext = html.slice(afterClose, i);
      if (html.slice(i, i + 7).toLowerCase() !== '<script' || (html.charAt(i + 7) !== '>' && !/\s/.test(html.charAt(i + 7)))) break;

      const tagEnd2 = findTagEnd(html, i + 7);
      if (tagEnd2 === -1) break;

      const attrs2Str = html.slice(i + 7, tagEnd2);

      RE_SCRIPT_CLOSE.lastIndex = tagEnd2 + 1;
      const close2 = RE_SCRIPT_CLOSE.exec(html);
      if (!close2) break;

      const a2 = parseAttrs(attrs2Str);

      // Check compatibility: No `src`, default JS type, no conflicting boolean
      // attributes, and `nonce` must be same or both absent
      if ('src' in a2 || !DEFAULT_JS_TYPES.has((a2.type || '').toLowerCase())) break;
      let boolConflict = false;
      for (const attr of SCRIPT_BOOL_ATTRS) {
        if ((attr in a1) !== (attr in a2)) { boolConflict = true; break; }
      }
      if (boolConflict || a1.nonce !== a2.nonce || (!mergedAny && insideMath(m1.index))) break;

      // Join with a semicolon, or with a newline where the first ends in a `//` comment
      const content2 = html.slice(tagEnd2 + 1, close2.index);
      const c1 = mergedContent.trim();
      const c2 = content2.trim();
      if (c1 && c2) {
        const lastLine = c1.slice(c1.lastIndexOf('\n') + 1);
        const separator = lastLine.includes('//') ? '\n' : (c1.endsWith(';') ? '' : ';');
        mergedContent = c1 + separator + c2;
      } else {
        mergedContent = c1 || c2;
      }

      afterClose = close2.index + close2[0].length;
      mergedAny = true;
      gap ||= gapNext;
    }

    if (mergedAny) {
      // Whitespace goes after the merged script, unless nothing or
      // whitespace is on either side anyway
      if (gap && (!m1.index || afterClose === html.length || RE_ASCII_WHITESPACE.test(html.charAt(m1.index - 1) + html.charAt(afterClose)))) {
        gap = '';
      }
      // Use first script’s attributes (they are compatible)
      segments.push(html.slice(consumedPos, m1.index), `<script${attrs1Str}>${mergedContent}</script>${gap}`);
      consumedPos = afterClose;
    }

    // Continue scanning after this script (skips `<script` occurrences inside content)
    RE_SCRIPT_OPEN.lastIndex = afterClose;
  }

  if (!segments.length) return html;
  segments.push(html.slice(consumedPos));
  return segments.join('');
}

/**
 * @param {string} value
 * @param {ProcessedOptions} options
 * @param {string} uidIgnore
 * @param {string[]} ignoredMarkupChunks
 */
async function createSortFns(value, options, uidIgnore, ignoredMarkupChunks) {
  const attrChains = options.sortAttributes && typeof options.sortAttributes !== 'function' && Object.create(null);
  const classChain = options.sortClassNames && typeof options.sortClassNames !== 'function' && new TokenChain();
  const resolveName = options.name;

  function attrNames(/** @type {HTMLAttribute[]} */ attrs) {
    return attrs.map(function (attr) {
      return resolveName(attr.name);
    });
  }

  const whitespaceSplitPatternScan = /[ \t\n\f\r]+/;
  const whitespaceSplitPatternSort = /[ \n\f\r]+/;

  async function scan(/** @type {string} */ input) {
    /** @type {string} */
    let currentTag;
    /** @type {string | undefined} */
    let currentType;
    const parser = new HTMLParser(input, {
      start: function (/** @type {string} */ tag, /** @type {HTMLAttribute[]} */ attrs, /** @type {boolean} */ unary) {
        if (attrChains) {
          // Lowercase, as the first pass writes names as in the source under `caseSensitive`
          const tagKey = resolveName(tag);
          if (!attrChains[tagKey]) {
            attrChains[tagKey] = new TokenChain();
          }
          attrChains[tagKey].add(attrNames(attrs));
        }
        for (const attr of attrs) {
          if (classChain && attr.value && resolveName(attr.name) === 'class') {
            const classes = trimWhitespace(attr.value).split(whitespaceSplitPatternScan);
            classChain.add(classes);
          } else if (options.processScripts && attr.name.toLowerCase() === 'type') {
            currentTag = tag;
            currentType = attr.value;
          }
        }
        // As on the main path: What a unary tag holds ends with the tag,
        // so no text can belong to it
        if (unary) {
          currentTag = '';
          currentType = undefined;
        }
      },
      end: function () {
        currentTag = '';
      },
      chars: async function (/** @type {string} */ text) {
        // Only HTML content is scanned recursively, not JSON-LD or other non-HTML script types
        if (options.processScripts && specialContentElements.has(currentTag) &&
            options.processScripts.indexOf(currentType ?? '') > -1 &&
            currentType === 'text/html') {
          await scan(text);
        }
      },
      wantsNextTag: false,
      continueOnParseError: options.continueOnParseError,
      selfClosingSlash: options.keepClosingSlash
    });

    try {
      await parser.parse();
    } catch (err) {
      // If parsing fails during analysis pass, skip it—there’s partial frequency
      // data from what can be parsed
      if (!options.continueOnParseError) {
        throw err;
      }
    }
  }

  // First-pass options: Aggressive minification is off, attribute transformations (like
  // `removeDefaultTypeAttributes`) stay. Custom-fragment UID markers (`uidAttr`) don’t
  // exist yet; `htmlmin:ignore` ones (`uidIgnore`) do and are expanded for analysis.
  const firstPassOptions = Object.assign({}, options, {
    sortAttributes: false,
    sortClassNames: false,
    // Disable aggressive minification that doesn’t affect attribute analysis
    collapseWhitespace: false,
    removeAttributeQuotes: false,
    removeTagWhitespace: false,
    decodeEntities: false,
    processScripts: false,
    // `ignoreCustomFragments` stays, and template syntax may not parse cleanly
    continueOnParseError: true,
    log: identity
  });

  // `scan()` reads `options` rather than `firstPassOptions`, so it needs the same leniency
  const originalContinueOnParseError = options.continueOnParseError;
  options.continueOnParseError = true;

  // Pre-compile the UID replacement pattern, and read the fragments the way the
  // main path does, so each keeps its own flags
  const uidReplacePattern = uidIgnore && ignoredMarkupChunks
    ? new RegExp('<!--' + uidIgnore + '(\\d+)-->', 'g')
    : null;
  const customFragments = (options.ignoreCustomFragments || []).map(toFragment);

  try {
    // Expand UID tokens back to the original content for frequency analysis
    let expandedValue = value;
    if (uidReplacePattern) {
      expandedValue = value.replace(uidReplacePattern, function (/** @type {string} */ _match, /** @type {string} */ index) {
        return ignoredMarkupChunks[+index] || '';
      });
      uidReplacePattern.lastIndex = 0;
    }

    const firstPassOutput = await minifyHTML(expandedValue, firstPassOptions);

    // Custom fragments are removed for frequency analysis, as HTML comments in start tags keep
    // attributes from parsing; a space in their place preserves attribute boundaries
    let scanValue = firstPassOutput;
    if (customFragments.length) {
      scanValue = replaceCustomFragments(firstPassOutput, customFragments, () => ' ');
    }

    await scan(scanValue);
  } finally {
    if (originalContinueOnParseError !== undefined) {
      options.continueOnParseError = originalContinueOnParseError;
    } else {
      delete options.continueOnParseError;
    }
  }
  if (attrChains) {
    const attrSorters = Object.create(null);
    for (const tag in attrChains) {
      attrSorters[tag] = attrChains[tag].createSorter();
    }
    // Memoize sorted attribute orders—attribute sets often repeat in templates
    const attrOrderCache = new LRU(500);

    options.sortAttributes = function (/** @type {string} */ tag, /** @type {HTMLAttribute[]} */ attrs) {
      if (attrs.length < 2) {
        return;
      }
      // Called with the name as written, as any `sortAttributes` function is
      const sorter = attrSorters[resolveName(tag)];
      if (sorter) {
        const names = attrNames(attrs);

        // Order-independent cache key
        const cacheKey = tag + ':' + names.slice().sort().join(',');
        let sortedNames = /** @type {string[] | undefined} */ (attrOrderCache.get(cacheKey));

        if (sortedNames === undefined) {
          // `sort` works in place, hence the copy
          sortedNames = sorter.sort(names.slice());
          attrOrderCache.set(cacheKey, sortedNames);
        }

        // Apply the sorted order to `attrs`
        const attrMap = Object.create(null);
        names.forEach(function (/** @type {string} */ name, /** @type {number} */ index) {
          (attrMap[name] || (attrMap[name] = [])).push(attrs[index]);
        });
        /** @type {string[]} */ (sortedNames).forEach(function (/** @type {string} */ name, /** @type {number} */ index) {
          attrs[index] = attrMap[name].shift();
        });
      }
    };
  }
  if (classChain) {
    const sorter = classChain.createSorter();
    // Memoize `sortClassNames` results—class lists often repeat in templates
    const classNameCache = new LRU(500);

    options.sortClassNames = function (/** @type {string} */ classNames) {
      // Fast path: Single class (no spaces) needs no sorting
      if (classNames.indexOf(' ') === -1) {
        return classNames;
      }

      const cached = /** @type {string | undefined} */ (classNameCache.get(classNames));
      if (cached !== undefined) {
        return cached;
      }

      // Expand UID tokens back to original content before sorting
      // Fast path: Skip if no HTML comments (UID markers) present
      let expandedValue = classNames;
      if (uidReplacePattern && classNames.indexOf('<!--') !== -1) {
        expandedValue = classNames.replace(uidReplacePattern, function (/** @type {string} */ _match, /** @type {string} */ index) {
          return ignoredMarkupChunks[+index] || '';
        });
        uidReplacePattern.lastIndex = 0;
      }
      const classes = expandedValue.split(whitespaceSplitPatternSort).filter(function(/** @type {string} */ cls) {
        return cls !== '';
      });
      const sorted = sorter.sort(classes);
      const result = sorted.join(' ');

      classNameCache.set(classNames, result);
      return result;
    };
  }
}

// Match `/^<\/([\w:-]+)>$/` by hand—the regex engine’s per-call setup costs more
// than the scan on these short buffer entries
/**
 * @param {string} str
 * @returns {string | null} The tag name, or `null` where the string is not a plain end tag
 */
function matchPlainEndTag(str) {
  const end = str.length;
  if (end < 4 || str.charCodeAt(0) !== 60 /* < */ || str.charCodeAt(1) !== 47 /* / */ || str.charCodeAt(end - 1) !== 62 /* > */) {
    return null;
  }
  for (let i = 2; i < end - 1; i++) {
    const code = str.charCodeAt(i);
    // `[\w:-]`: Letters, digits, `_`, `:`, `-`
    if (!((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95 || code === 58 || code === 45)) {
      return null;
    }
  }
  return str.slice(2, end - 1);
}

/**
 * @param {string} value
 * @param {ProcessedOptions} options
 * @param {boolean} [partialMarkup] - Whether treating input as partial markup
 * @returns {Promise<string>}
 */
async function minifyHTML(value, options, partialMarkup) {
  // Input length limit, against ReDoS
  if (options.maxInputLength && value.length > options.maxInputLength) {
    throw new Error(`Input length (${value.length}) exceeds maximum allowed length (${options.maxInputLength})`);
  }

  if (options.collapseWhitespace) {
    value = collapseWhitespace(value, options, true, true);
  }

  const resolveName = options.name;
  /** @type {HTMLAttribute[]} */
  const emptyAttrs = [];

  /** @type {string[]} */
  const buffer = [];
  // Parallel to `buffer`: whether the entry is a tag—the only place lines may break
  const bufferTags = options.maxLineLength ? /** @type {boolean[]} */ ([]) : null;
  /** @type {string} */
  let charsPrevTag = '';
  let currentChars = '';
  /** @type {boolean} */
  let hasChars = false;
  // Open elements under `removeEmptyElements`, so an element whose content
  // went is removed, too: where its start tag sits in `buffer`, and whether
  // anything kept went in since
  /** @type {Array<{tag: string, index: number, empty: boolean}>} */
  const openElements = [];
  // Under `selfCloseForeignElements`, the open `svg` and `math` elements and the integration points
  // in them, whose children are HTML, which a slash does not close
  /** @type {string[]} */
  const foreignScopes = [];
  // A start tag the parser implied without writing it, whose end tag, if it comes next, is a stray
  // one that browsers read as an empty element (as `</p>` is), so it must not be omitted
  let impliedStartTag = '';
  // Whether the parser found the document to be in no-quirks mode, where `table` closes a `p`
  let tableClosesP = false;
  // Under `collapseWhitespace`, the text whose trailing whitespace sits before or
  // between elements that don’t render, kept until what follows them shows whether
  // it separates anything; whether the text being processed is such text; and how
  // deep inside such elements parsing is
  let transparentGapIndex = -1;
  let transparentGapPending = false;
  let transparentDepth = 0;
  let currentTag = '';
  /** @type {Array<{name: string, value?: string, quote?: string, customAssign?: string, customOpen?: string, customClose?: string}>} */
  let currentAttrs = [];
  /** @type {string[]} */
  const stackNoTrimWhitespace = [];
  /** @type {string[]} */
  const stackNoCollapseWhitespace = [];
  let preTextareaDepth = 0; // Count of `pre`/`textarea` entries in `stackNoTrimWhitespace`
  // Where the last element whose whitespace may not be trimmed ended in `buffer`;
  // what lies up to there stays as written, also where `canTrimWhitespace` decides
  // by attributes the trim walk lacks
  let noTrimEndIndex = -1;
  // The same for the last element whose whitespace may not be collapsed
  let noCollapseEndIndex = -1;
  let optionalStartTag = '';
  let optionalEndTag = '';
  let optionalEndTagEmitted = false;
  // Whether a node was removed since the last output
  let removed = false;
  // Whether the latest text was kept verbatim, as in `pre` or `script`
  let textVerbatim = false;
  /** @type {string[]} */
  const ignoredMarkupChunks = [];
  /** @type {Array<[string, string, string]>} */
  const ignoredCustomMarkupChunks = [];
  // Custom fragments whose surrounding whitespace is never trimmed: in tags, where it
  // separates attributes, and in CSS and JavaScript, where minifiers can’t judge it
  /** @type {Set<number>} */
  const customMarkupInTags = new Set();
  /** @type {Set<number>} */
  const customMarkupInCode = new Set();
  // Attributes joined with the custom fragments they run into, to be written as they are
  /** @type {WeakSet<HTMLAttribute>} */
  const opaqueAttrs = new WeakSet();
  /** @type {string | undefined} */
  let uidIgnore;
  /** @type {RegExp | undefined} */
  let uidIgnorePlaceholderPattern;
  /** @type {string | undefined} */
  let uidAttr;
  /** @type {RegExp | undefined} */
  let uidPattern;
  /** @type {RegExp | undefined} */
  let uidAttrLeadingPattern;
  /** @type {RegExp | undefined} */
  let uidAttrExactPattern;
  // Create inline tags/text sets with custom elements
  const customElementsInput = options.inlineCustomElements ?? [];
  const customElementsArr = Array.isArray(customElementsInput) ? customElementsInput : Array.from(customElementsInput);
  const normalizedCustomElements = customElementsArr.map(name => resolveName(name));
  // Fast path: Reuse base sets if no custom elements
  const inlineTextSet = normalizedCustomElements.length
    ? new Set([...inlineElementsToKeepWhitespaceWithin, ...normalizedCustomElements])
    : inlineElementsToKeepWhitespaceWithin;
  const inlineElements = normalizedCustomElements.length
    ? new Set([...inlineElementsToKeepWhitespaceAround, ...normalizedCustomElements])
    : inlineElementsToKeepWhitespaceAround;
  const inlineSets = normalizedCustomElements.length
    ? buildInlineSets(inlineElements, inlineTextSet)
    : defaultInlineSets;

  /** @type {Array<{tag: string, attrs: {[x: string]: string | undefined} | null}>} */
  let removeEmptyElementsExcept;
  if (options.removeEmptyElementsExcept && !Array.isArray(options.removeEmptyElementsExcept)) {
    options.log('Warning: `removeEmptyElementsExcept` option must be an array, received: ' + typeof options.removeEmptyElementsExcept);
    removeEmptyElementsExcept = [];
  } else {
    removeEmptyElementsExcept = parseRemoveEmptyElementsExcept(options.removeEmptyElementsExcept || [], options);
  }

  // Temporarily replace ignored chunks with comments, so whatever they hold needn’t be parsed
  if (value.indexOf('<!-- htmlmin:ignore -->') !== -1) {
    // Use `indexOf`-based O(n) loop instead of a global regex with [\s\S]*? to avoid O(n²)
    // backtracking on adversarial HTML with many `<!--` prefixes but no closing marker
    const ignoreMarker = '<!-- htmlmin:ignore -->';
    const ignoreMarkerLen = ignoreMarker.length;
    let ignoreResult = '';
    let ignorePos = 0;
    while (ignorePos < value.length) {
      const ignoreStart = value.indexOf(ignoreMarker, ignorePos);
      if (ignoreStart === -1) { ignoreResult += value.slice(ignorePos); break; }
      ignoreResult += value.slice(ignorePos, ignoreStart);
      const ignoreEnd = value.indexOf(ignoreMarker, ignoreStart + ignoreMarkerLen);
      if (ignoreEnd === -1) { ignoreResult += value.slice(ignoreStart); break; }
      const group1 = value.slice(ignoreStart + ignoreMarkerLen, ignoreEnd);
      if (!uidIgnore) {
        uidIgnore = uniqueId(value);
        const pattern = new RegExp('^' + uidIgnore + '([0-9]+)$');
        uidIgnorePlaceholderPattern = new RegExp('^<!--' + uidIgnore + '(\\d+)-->$');
        if (options.ignoreCustomComments) {
          options.ignoreCustomComments = options.ignoreCustomComments.slice();
        } else {
          options.ignoreCustomComments = [];
        }
        options.ignoreCustomComments.push(pattern);
      }
      const token = '<!--' + uidIgnore + ignoredMarkupChunks.length + '-->';
      ignoredMarkupChunks.push(group1);
      ignoreResult += token;
      ignorePos = ignoreEnd + ignoreMarkerLen;
    }
    value = ignoreResult;
  }

  // Sort functions are created after `htmlmin:ignore` processing but before custom fragment UID
  // markers, so frequency analysis can reach ignored content via UID tokens
  if ((options.sortAttributes && typeof options.sortAttributes !== 'function') ||
      (options.sortClassNames && typeof options.sortClassNames !== 'function')) {
    await createSortFns(value, options, uidIgnore ?? '', ignoredMarkupChunks);
  }

  const customFragments = (options.ignoreCustomFragments || []).map(toFragment);
  if (customFragments.length) {
    // Temporarily replace custom ignored fragments with unique attributes
    const replaceFragment = function (/** @type {string} */ match) {
      if (!uidAttr) {
        uidAttr = uniqueId(value);
        uidPattern = new RegExp('(\\s*)' + uidAttr + '([0-9]+)' + uidAttr + '(\\s*)', 'g');
        uidAttrLeadingPattern = new RegExp('^\\s*' + uidAttr + '(\\d+)' + uidAttr);
        uidAttrExactPattern = new RegExp('^' + uidAttr + '(\\d+)' + uidAttr + '$');

        if (options.minifyCSS !== identity) {
          options.minifyCSS = (function (/** @type {ProcessedOptions['minifyCSS']} */ fn) {
            return function (/** @type {string} */ text, /** @type {string | undefined} */ type, /** @type {ProcessedOptions['cssContext']} */ context) {
              text = text.replace(/** @type {RegExp} */ (uidPattern), function (/** @type {string} */ _match, /** @type {string} */ _prefix, /** @type {string} */ index) {
                const chunks = ignoredCustomMarkupChunks[+index];
                customMarkupInCode.add(+index);
                return (chunks?.[1] ?? '') + uidAttr + index + uidAttr + (chunks?.[2] ?? '');
              });

              return fn(text, type, context);
            };
          })(options.minifyCSS);
        }

        if (options.minifyJS !== identity) {
          options.minifyJS = (function (/** @type {ProcessedOptions['minifyJS']} */ fn) {
            return function (/** @type {string} */ text, /** @type {boolean | undefined} */ inline, /** @type {boolean | undefined} */ isModule) {
              return fn(text.replace(/** @type {RegExp} */ (uidPattern), function (/** @type {string} */ _match, /** @type {string} */ _prefix, /** @type {string} */ index) {
                const chunks = ignoredCustomMarkupChunks[+index];
                customMarkupInCode.add(+index);
                return (chunks?.[1] ?? '') + uidAttr + index + uidAttr + (chunks?.[2] ?? '');
              }), inline, isModule);
            };
          })(options.minifyJS);
        }
      }

      const token = uidAttr + ignoredCustomMarkupChunks.length + uidAttr;
      // Split off leading and trailing whitespace without a regex, which would
      // backtrack quadratically over inner whitespace runs
      const leading = match.length - match.trimStart().length;
      const trailing = leading === match.length ? 0 : match.length - match.trimEnd().length;
      ignoredCustomMarkupChunks.push([match, match.slice(0, leading), match.slice(match.length - trailing)]);
      return '\t' + token + '\t';
    };

    value = replaceCustomFragments(value, customFragments, replaceFragment);
  }

  // HTML reads every line break as a line feed, while ignored markup and custom fragments,
  // now placeholders, stay as written
  if (value.indexOf('\r') !== -1) {
    value = value.replace(RE_LINE_BREAK_CR, '\n');
  }

  // Custom fragment and `htmlmin:ignore` placeholders hold these
  const markers = [uidAttr, uidIgnore].filter(marker => marker !== undefined);

  // Record the custom fragments in (part of) a tag
  function markTagFragments(/** @type {string} */ str) {
    for (const uidMatch of str.matchAll(/** @type {RegExp} */ (uidPattern))) {
      customMarkupInTags.add(+(uidMatch[2] ?? 0));
    }
  }

  // Source text of an attribute, as far as it matters
  function rawAttr(/** @type {HTMLAttribute} */ attr) {
    if (opaqueAttrs.has(attr)) {
      return attr.name;
    }
    let raw = attr.name;
    // Skip values the parser filled in for bare boolean attributes
    if (attr.value !== undefined && !(attr.quote === '' && attr.value === attr.name)) {
      raw += (attr.customAssign ?? '=') + (attr.quote ?? '') + attr.value + (attr.quote ?? '');
    }
    return (attr.customOpen ?? '') + raw + (attr.customClose ?? '');
  }

  /**
   * Join each attribute a custom fragment runs into without whitespace with that fragment,
   * so that no later step separates, drops, changes, or reorders them
   * @param {HTMLAttribute[]} attrs - Joined in place
   * @returns {boolean} Whether the first attribute runs into the tag name
   */
  function joinFragmentAttrs(attrs) {
    const pattern = /** @type {RegExp} */ (uidAttrExactPattern);
    let joinsTag = false;
    let writeIndex = 0;
    // Padding of the previous attribute if that is a fragment without value
    /** @type {[string, string, string] | null | undefined} */
    let prevChunks = null;
    for (const attr of attrs) {
      const uidMatch = pattern.exec(attr.name);
      const chunks = uidMatch ? ignoredCustomMarkupChunks[+(uidMatch[1] ?? 0)] : null;
      const joins = prevChunks ? prevChunks[2] === '' : chunks?.[1] === '';
      prevChunks = attr.value === undefined ? chunks : null;
      if (!joins) {
        attrs[writeIndex++] = attr;
        continue;
      }
      const prev = writeIndex ? attrs[writeIndex - 1] : undefined;
      if (!prev) {
        joinsTag = true;
      }
      /** @type {HTMLAttribute} */
      const joined = { name: (prev ? rawAttr(prev) : '') + rawAttr(attr), customAssign: '=', customOpen: '', customClose: '', quote: '' };
      opaqueAttrs.add(joined);
      attrs[prev ? writeIndex - 1 : writeIndex++] = joined;
    }
    attrs.length = writeIndex;
    return joinsTag;
  }

  /**
   * Restore the whitespace on one side of a custom fragment
   * @param {string} str - Whitespace the minifier left there and the fragment’s own padding
   * @param {boolean} trim
   * @param {boolean} leading
   */
  function restoreFragmentSide(str, trim, leading) {
    if (!str) {
      return str;
    }
    return collapseWhitespace(str, {
      preserveLineBreaks: options.preserveLineBreaks,
      conservativeCollapse: !trim
    }, leading, !leading);
  }

  // Under `caseSensitive`, names are read in lowercase all the same, while `buffer` and hooks
  // get them as written, so the defaults a hook may call take any spelling then
  const namesAsWritten = Boolean(options.namesAsWritten);
  const defaultCanCollapse = namesAsWritten
    ? (/** @type {string} */ tag) => defaultCanCollapseWhitespace(tag.toLowerCase())
    : defaultCanCollapseWhitespace;
  const defaultCanTrim = namesAsWritten
    ? (/** @type {string} */ tag) => defaultCanTrimWhitespace(tag.toLowerCase())
    : defaultCanTrimWhitespace;

  // The defaults decide by `tag`, a hook gets `tagOut`; without a hook, the
  // option holds the default itself
  function canCollapseWhitespace(/** @type {string} */ tag, /** @type {string} */ tagOut, /** @type {HTMLAttribute[]} */ attrs) {
    const hook = options.canCollapseWhitespace;
    return hook === defaultCanCollapseWhitespace ? defaultCanCollapseWhitespace(tag) : hook(tagOut, attrs, defaultCanCollapse);
  }

  function canTrimWhitespace(/** @type {string} */ tag, /** @type {string} */ tagOut, /** @type {HTMLAttribute[]} */ attrs) {
    const hook = options.canTrimWhitespace;
    return hook === defaultCanTrimWhitespace ? defaultCanTrimWhitespace(tag) : hook(tagOut, attrs, defaultCanTrim);
  }

  function bufferPush(/** @type {string} */ entry, /** @type {boolean} */ isTag) {
    buffer.push(entry);
    bufferTags?.push(isTag);
    if (entry) removed = false;
  }

  function bufferTruncate(/** @type {number} */ length) {
    buffer.length = Math.max(0, length);
    if (bufferTags) bufferTags.length = buffer.length;
    if (transparentGapIndex >= buffer.length) transparentGapIndex = -1;
    if (noTrimEndIndex >= buffer.length) noTrimEndIndex = -1;
    if (noCollapseEndIndex >= buffer.length) noCollapseEndIndex = -1;
    removed = true;
  }

  // The nearest entries before and from `index` that aren’t empty, as removed nodes leave them
  /** @returns {[number, number]} */
  function findNeighbors(/** @type {number} */ index) {
    let before = index - 1;
    while (before >= 0 && buffer[before] === '') {
      before--;
    }
    let after = index;
    while (after < buffer.length && buffer[after] === '') {
      after++;
    }
    return [before, after];
  }

  // With whitespace kept as is, a removed node must not leave a line of nothing but
  // whitespace behind: The text around the removal (at `index`) drops that line. The start
  // of the output counts as a line break, and blank lines of the source stay.
  function removeWhitespaceLine(/** @type {number} */ index) {
    const [first, after] = findNeighbors(index);
    // The end of the output is left to `trimOutputWhitespace`
    if (after === buffer.length) {
      return;
    }
    const next = buffer[after] ?? '';
    if (!RE_BLANKS_LINE_BREAK_START.test(next)) {
      return;
    }
    // Blanks between nodes removed from the same line belong to that line
    let before = first;
    while (before >= 0 && (buffer[before] === '' || RE_BLANKS_ONLY.test(buffer[before] ?? ''))) {
      before--;
    }
    const prev = buffer[before] ?? '';
    if (before >= 0 && !RE_LINE_BREAK_BLANKS_END.test(prev)) {
      return;
    }
    for (let i = before + 1; i <= first; i++) {
      buffer[i] = '';
    }
    // The line break goes on the side of the text before the removal, so that the text after
    // it keeps its own for a removal that may follow
    if (before < 0) {
      buffer[after] = next.replace(RE_BLANKS_LINE_BREAK_START, '');
    } else {
      buffer[before] = prev.replace(RE_LINE_BREAK_BLANKS_END, '');
      buffer[after] = next.replace(RE_BLANKS_START, '');
    }
  }

  // Whitespace at either end of the output goes, but not verbatim whitespace, nor whitespace
  // that `conservativeCollapse` or `preserveLineBreaks` promise to keep, nor that of partial
  // markup, whose ends join other markup
  function trimOutputWhitespace() {
    if (options.partialMarkup || (options.collapseWhitespace && (options.conservativeCollapse || options.preserveLineBreaks))) {
      return;
    }
    // Tags start with `<` and end with `>`, so whitespace at either end belongs to text
    if (!textVerbatim) {
      let index = buffer.length - 1;
      while (index >= 0 && (buffer[index] === '' || RE_WS_ONLY.test(buffer[index] ?? ''))) {
        buffer[index--] = '';
      }
      if (index >= 0) {
        buffer[index] = (buffer[index] ?? '').replace(RE_WS_END, '');
      }
    }
    let index = 0;
    while (index < buffer.length && (buffer[index] === '' || RE_WS_ONLY.test(buffer[index] ?? ''))) {
      buffer[index++] = '';
    }
    if (index < buffer.length) {
      buffer[index] = (buffer[index] ?? '').replace(RE_WS_START, '');
    }
  }

  function lastStartTagIndex() {
    let index = buffer.length - 1;
    while (index > 0 && !RE_START_TAG.test(buffer[index] ?? '')) {
      index--;
    }
    return index;
  }

  function removeStartTag() {
    bufferTruncate(lastStartTagIndex());
  }

  // Write the last start tag as self-closing, where it is the last thing written and holds no
  // custom fragment, which may write anything; returns whether it did
  function closeLastStartTag() {
    const start = lastStartTagIndex();
    let last = buffer.length - 1;
    while (last > start && buffer[last] === '') {
      last--;
    }
    for (let i = start; i <= last; i++) {
      const entry = buffer[i] ?? '';
      if ((i > start && entry[0] === '<') || (uidAttr && entry.indexOf(uidAttr) !== -1)) {
        return false;
      }
    }
    const tagText = buffer[last] ?? '';
    if (!tagText.endsWith('>') || tagText.endsWith('/>')) {
      return false;
    }
    const tagOpen = tagText.slice(0, -1);
    // A slash right after an unquoted value would belong to the value
    buffer[last] = tagOpen + (RE_UNQUOTED_VALUE_END.test(tagOpen) ? ' />' : '/>');
    return true;
  }

  /** @param {string} lowerTag */
  function enterForeignScope(lowerTag) {
    if (lowerTag === 'svg' || lowerTag === 'math' ||
        (options.namespaceForeign && integrationPointsForeign[options.namespaceForeign].has(lowerTag))) {
      foreignScopes.push(lowerTag);
    }
  }

  // Leaves the scope the element opened, if any; returns whether a slash would close the element
  /** @param {string} lowerTag */
  function leaveForeignScope(lowerTag) {
    if (foreignScopes[foreignScopes.length - 1] === lowerTag) {
      foreignScopes.pop();
    }
    const scope = foreignScopes[foreignScopes.length - 1];
    return lowerTag === 'svg' || lowerTag === 'math' || scope === undefined || scope === 'svg' || scope === 'math';
  }

  function markOpenElementFilled() {
    // Guarded, as reading index -1 is a slow property lookup, and this runs for every text node
    if (openElements.length) {
      /** @type {{empty: boolean}} */ (openElements[openElements.length - 1]).empty = false;
    }
  }

  // Whether the element being parsed holds text rather than markup. The namespace decides
  // this, not the name alone: Only HTML elements do—an SVG or MathML `script` or `title`
  // holds markup like any foreign element
  function holdsRawText() {
    return rawTextElements.has(currentTag) && !options.insideForeignContent;
  }

  // Whether whitespace-only text between tags survives minification
  function keepsWhitespace() {
    return !options.collapseWhitespace || Boolean(options.conservativeCollapse) || Boolean(options.preserveLineBreaks);
  }

  // The two whitespace runs an omitted tag separated become one run, which collapses to the
  // single character it is due: a line break under `preserveLineBreaks`, a no-break space
  // where the run holds one, a space under `conservativeCollapse`
  function mergeWhitespaceRuns(/** @type {number} */ index) {
    const [before, after] = findNeighbors(index);
    if (before < 0 || after >= buffer.length) {
      return;
    }
    const prev = buffer[before] ?? '';
    const next = buffer[after] ?? '';
    if (!RE_WS_NBSP_END.test(prev) || !RE_WS_START.test(next)) {
      return;
    }
    // A line break the run already carries outranks the whitespace ahead of it; trimming
    // the other side takes ASCII whitespace only, so a no-break space stays as is
    if (options.preserveLineBreaks && /[\n\r]/.test((next.match(RE_WS_START) ?? [''])[0])) {
      buffer[before] = prev.replace(RE_WS_END, '');
    } else {
      buffer[after] = next.replace(RE_WS_START, '');
    }
  }

  // `insideNoTrim` stands in for the stack once the end tag that omits this one has left it
  function removeEndTag(/** @type {boolean} */ insideNoTrim = false) {
    let index = buffer.length - 1;
    while (index > 0 && !RE_END_TAG.test(buffer[index] ?? '')) {
      index--;
    }
    // Text that follows the end tag is kept as is, so drop the tag alone. Whitespace kept
    // verbatim—in `pre`, in `textarea`, or wherever `canTrimWhitespace` says so—counts as
    // kept text too, no matter how whitespace is collapsed elsewhere.
    const noTrim = insideNoTrim || stackNoTrimWhitespace.length > 0;
    if (index < buffer.length - 1 && (keepsWhitespace() || noTrim) && RE_END_TAG.test(buffer[index] ?? '')) {
      buffer.splice(index, 1);
      bufferTags?.splice(index, 1);
      // Collapsed whitespace can merge, kept whitespace can leave a line of only whitespace
      if (!noTrim) {
        if (options.collapseWhitespace) {
          mergeWhitespaceRuns(index);
        } else {
          removeWhitespaceLine(index);
        }
      }
      return;
    }
    bufferTruncate(index);
  }

  // Look for trailing whitespace, bypassing inline tags
  function trimTrailingWhitespace(/** @type {number} */ index, /** @type {string} */ nextTag) {
    // Nothing to the left of the text is in play here, so only its trailing run can
    // change—unless preserved line breaks bring the leading run into play, too
    const trailingOnly = !options.preserveLineBreaks;
    for (let prevTag = ''; index > noTrimEndIndex && canTrimWhitespace(namesAsWritten ? prevTag.toLowerCase() : prevTag, prevTag, emptyAttrs); index--) {
      const str = buffer[index] ?? '';
      const endTagName = matchPlainEndTag(str);
      if (endTagName !== null) {
        prevTag = endTagName;
        continue;
      }
      // A tag ends the search, and so does text that survives collapsing. Text with no
      // trailing run comes back from the call unchanged, so it can end the search on
      // the spot; empty text cannot, as the search has to carry on past it
      if (str.charCodeAt(str.length - 1) === 62 /* > */) {
        break;
      }
      if (trailingOnly && str && !endsWithWhitespace(str)) {
        break;
      }
      buffer[index] = collapseWhitespaceSmart(str, '', nextTag, emptyAttrs, emptyAttrs, options, inlineSets, !stackNoCollapseWhitespace.length && index > noCollapseEndIndex);
      if (buffer[index]) {
        break;
      }
    }
  }

  // Look for trailing whitespace in earlier text that a following comment, or an empty element
  // removed since, kept from being trimmed
  function squashTrailingWhitespace(/** @type {string} */ nextTag) {
    // Fast path: With no transparent gap pending, a start tag or text without trailing
    // whitespace last in the buffer ends the walk below on that entry. That leaves text
    // alone as well where `preserveLineBreaks` has the walk collapse it again, as the
    // text’s own pass collapsed it already.
    if (transparentGapIndex === -1) {
      const last = buffer[buffer.length - 1] ?? '';
      if (last) {
        if (last.charCodeAt(0) !== 60 /* < */) {
          if (!endsWithWhitespace(last)) {
            return;
          }
        } else {
          const second = last.charCodeAt(1);
          if (second !== 47 /* / */ && second !== 33 /* ! */ && last.charCodeAt(last.length - 1) === 62 /* > */) {
            return;
          }
        }
      }
    }
    if (transparentGapIndex !== -1 && !transparentDepth && !inlineElementsTransparentAfter.has(nextTag) && !inlineElementsTransparent.has(nextTag)) {
      settleTransparentGap(collapseWhitespaceSmart(' ', '', nextTag, emptyAttrs, emptyAttrs, options, inlineSets) !== '');
    }
    let charsIndex = buffer.length - 1;
    // Step back over every trailing comment and empty entry, not just one—a single step
    // stops the search at the comment itself, leaving whitespace behind that a second
    // minification run then removes
    while (charsIndex > 0) {
      const item = buffer[charsIndex] ?? '';
      // Comments and empty entries only, as `<!…` or nothing at all
      const skippable = item === '' || (item.charCodeAt(0) === 60 /* < */ && item.charCodeAt(1) === 33 /* ! */);
      if (!skippable || (uidIgnore && item.indexOf(uidIgnore) !== -1)) {
        break;
      }
      charsIndex--;
    }
    // Right before an element that doesn’t render, the text’s own pass has
    // weighed both sides already
    if (charsIndex === buffer.length - 1 && inlineElementsTransparent.has(nextTag)) {
      return;
    }
    trimTrailingWhitespace(charsIndex, nextTag);
  }

  // Keep or trim the whitespace pending before or between elements that don’t render
  function settleTransparentGap(/** @type {boolean} */ keep) {
    if (!keep) {
      buffer[transparentGapIndex] = collapseWhitespace(buffer[transparentGapIndex] ?? '', options, false, true);
    }
    transparentGapIndex = -1;
  }

  // The index of the start tag whose attributes, which follow it as entries
  // of their own, end at `index`, or -1 for text
  function findAttributesStartTag(/** @type {number} */ index) {
    if ((buffer[index] ?? '').charCodeAt((buffer[index] ?? '').length - 1) !== 62 /* > */) return -1;
    for (let tagIndex = index - 1; tagIndex >= 0; tagIndex--) {
      const str = buffer[tagIndex] ?? '';
      if (str.charCodeAt(0) === 60 /* < */) {
        return RE_START_TAG.test(str) && str.charCodeAt(str.length - 1) !== 62 /* > */ ? tagIndex : -1;
      }
      if (!str || str.charCodeAt(str.length - 1) === 62 /* > */) return -1;
    }
    return -1;
  }

  // Whether what comes before the elements that don’t render at the end of `buffer`
  // would run into what follows them; without `skipAttributes`, the scan stops at
  // a start tag’s attributes and says yes, as stepping over them on every
  // call makes the scan quadratic over long runs
  function precedesTransparentRun(/** @type {boolean} */ skipAttributes = false) {
    for (let index = buffer.length - 1; index >= 0; index--) {
      let str = buffer[index] ?? '';
      if (!str) continue;
      if (str.charCodeAt(0) !== 60 /* < */) {
        const tagIndex = skipAttributes ? findAttributesStartTag(index) : -1;
        if (tagIndex === -1) {
          return !endsWithWhitespace(str);
        }
        index = tagIndex;
        str = buffer[index] ?? '';
      }
      // Comments don’t render, whereas what an `htmlmin:ignore` block
      // or a processing instruction stands for may
      if (str.charCodeAt(1) === 33 /* ! */ || str.charCodeAt(1) === 63 /* ? */) {
        if (str.charCodeAt(1) === 63 || (uidIgnore && str.indexOf(uidIgnore) !== -1)) return true;
        continue;
      }
      const endTagName = matchPlainEndTag(str);
      const tag = (endTagName === null ? (RE_START_TAG_NAME.exec(str)?.[1] ?? '') : '/' + endTagName).toLowerCase();
      if (!inlineElementsTransparentAfter.has(tag)) {
        return collapseWhitespaceSmart(' ', tag, '', emptyAttrs, emptyAttrs, options, inlineSets) !== '';
      }
      // Skip what an element that doesn’t render holds
      if (endTagName !== null) {
        const startTag = '<' + endTagName.toLowerCase();
        // Only the start of each entry is compared, as what such an element holds can be large
        while (index > 0 && (buffer[index - 1] ?? '').slice(0, startTag.length).toLowerCase() !== startTag) {
          index--;
        }
        index--;
      }
    }
    return false;
  }

  // Per-text-node context for `charsCollapse`/`charsFinalize`, set by the `chars`
  // handler before either phase runs; shared variables (rather than parameters)
  // let both phases live at this scope—`charsCollapse` reassigns `textPrevTag`
  // and `charsFinalize` must see that change. Defining the phases inside the
  // `chars` handler instead would allocate two closures per text node.
  /** @type {string} */
  let textPrevTag = '';
  /** @type {string} */
  let textNextTag = '';
  /** @type {HTMLAttribute[]} */
  let textPrevAttrs = emptyAttrs;
  /** @type {HTMLAttribute[]} */
  let textNextAttrs = emptyAttrs;
  // Whether the text is in foreign content, and if so, whether it was read as HTML reads it
  // and so is to be escaped again
  let textForeign = false;
  let textForeignDecoded = false;

  // Whitespace collapsing phase (sync)
  function charsCollapse(/** @type {string} */ text) {
    // Trim a single trailing newline inside `pre`/`textarea`, often a template engine artifact
    // (several are likely intentional formatting)
    if (options.collapseWhitespace && stackNoTrimWhitespace.length) {
      const topTag = stackNoTrimWhitespace[stackNoTrimWhitespace.length - 1];
      if (preTextareaDepth > 0) {
        // Treat CRLF (`\r\n`), CR (`\r`), and LF (`\n`) as single line-ending units
        if (textNextTag && textNextTag === '/' + topTag && /[^\r\n](?:\r\n|\r|\n)[ \t]*$/.test(text)) {
          text = text.replace(RE_LINE_BREAK_BLANKS_END, '');
        }
      }
    }
    if (options.collapseWhitespace) {
      if (!stackNoTrimWhitespace.length) {
        // When the prev item is a UID placeholder, compute its effective tag name for whitespace
        // decisions; this is only used in `collapseWhitespaceSmart`—`textPrevTag` itself is not
        // modified, to avoid side effects on the `inlineTextSet` branch below
        let effectivePrevTag = textPrevTag;
        if (textPrevTag === 'comment') {
          const prevComment = buffer[buffer.length - 1] ?? '';
          if (!uidIgnore || prevComment.indexOf(uidIgnore) === -1) {
            if (!prevComment) {
              textPrevTag = charsPrevTag;
              effectivePrevTag = textPrevTag;
            }
            if (buffer.length > 1 && (!prevComment || (!options.conservativeCollapse && / $/.test(currentChars)))) {
              const charsIndex = buffer.length - 2;
              buffer[charsIndex] = (buffer[charsIndex] ?? '').replace(/\s+$/, function (trailingSpaces) {
                text = trailingSpaces + text;
                return '';
              });
            }
          } else if (uidIgnorePlaceholderPattern && textNextTag !== 'comment') {
            // UID placeholder followed by a real element—derive the effective `prevTag` from the
            // placeholder’s last HTML tag so `collapseWhitespaceSmart` can make the right call;
            // `commentFinalize` handles a `textNextTag` of `comment` (another UID placeholder)
            const match = prevComment.match(uidIgnorePlaceholderPattern);
            if (match) {
              const idx = +(match[1] ?? '');
              if (idx < ignoredMarkupChunks.length) {
                const content = ignoredMarkupChunks[idx];
                const group = content && findLastHtmlTag(content);
                if (group) {
                  const isClose = group.charAt(0) === '/';
                  const tagName = resolveName(isClose ? group.slice(1) : group);
                  effectivePrevTag = isClose ? '/' + tagName : tagName;
                }
              }
            }
          }
        }
        if (textPrevTag) {
          if (textPrevTag === '/nobr' || textPrevTag === 'wbr') {
            if (/^\s/.test(text)) {
              let tagIndex = buffer.length - 1;
              while (tagIndex > 0 && (namesAsWritten ? (buffer[tagIndex] ?? '').toLowerCase() : buffer[tagIndex] ?? '').lastIndexOf('<' + textPrevTag) !== 0) {
                tagIndex--;
              }
              trimTrailingWhitespace(tagIndex - 1, 'br');
            }
          } else if (inlineSets.withinEither.has(textPrevTag)) {
            text = collapseWhitespace(text, options, /(?:^|\s)$/.test(currentChars), false, false, stackNoCollapseWhitespace.length > 0);
          }
        }
        if (textPrevTag || textNextTag) {
          let collapsed = collapseWhitespaceSmart(text, effectivePrevTag, textNextTag, textPrevAttrs, textNextAttrs, options, inlineSets, !stackNoCollapseWhitespace.length);
          if (!transparentDepth && inlineElementsTransparentAfter.has(textPrevTag)) {
            // Between elements that don’t render, whitespace stays pending when it may
            // separate text, and one space does
            if (!collapsed && text && inlineElementsTransparent.has(textNextTag)) {
              if (transparentGapIndex === -1 && precedesTransparentRun()) {
                transparentGapPending = true;
                text = ' ';
              } else {
                text = '';
              }
            } else {
              // Text that follows decides, while a tag that follows does so in
              // `squashTrailingWhitespace`
              if (RE_LEADING_WHITESPACE.test(collapsed)) {
                if (transparentGapIndex !== -1) settleTransparentGap(false);
                // Where nothing before the elements renders a space, the text’s own goes, too
                if (!options.conservativeCollapse && !precedesTransparentRun(true)) {
                  collapsed = collapseWhitespace(collapsed, options, true, false);
                }
              } else if (transparentGapIndex !== -1 && collapsed) {
                settleTransparentGap(true);
              }
              text = collapsed;
            }
          } else {
            text = collapsed;
            // Whitespace before an element that doesn’t render waits for what follows it, too
            if (!transparentDepth && inlineElementsTransparent.has(textNextTag) && endsWithWhitespace(text)) {
              transparentGapPending = true;
            }
          }
        } else {
          text = collapseWhitespace(text, options, true, true);
        }
        if (!text && RE_TRAILING_WHITESPACE.test(currentChars) && textPrevTag && textPrevTag.charAt(0) === '/') {
          trimTrailingWhitespace(buffer.length - 1, textNextTag);
        }
      }
      // Whitespace that may not be trimmed stays verbatim, as in `pre`
      if (!stackNoCollapseWhitespace.length && !stackNoTrimWhitespace.length && textNextTag !== 'html' && !(textPrevTag && textNextTag)) {
        text = collapseWhitespace(text, options, false, false, true);
      }
      if (options.collapseNoBreakSpaces && !stackNoCollapseWhitespace.length && !holdsRawText()) {
        text = collapseNoBreakSpaces(text, options);
      }
    }
    return text;
  }

  // Finalization phase (sync): Optional tag handling, entity re-encoding, buffer push
  function charsFinalize(/** @type {string} */ text) {
    if (options.removeOptionalTags && text) {
      // UID-attr tokens are padded with `\t`, which would falsely look like leading whitespace;
      // resolve single-token text to its actual content for the space/comment checks below
      let effectiveText = text;
      if (uidAttrLeadingPattern && uidAttr && text.includes(uidAttr)) {
        const uidMatch = uidAttrLeadingPattern.exec(text);
        if (uidMatch) {
          const idx = +(uidMatch[1] ?? 0);
          const chunks = idx < ignoredCustomMarkupChunks.length ? ignoredCustomMarkupChunks[idx] : null;
          if (chunks != null) {
            effectiveText = chunks[0] ?? '';
          }
        }
      }
      // `<html>` may be omitted if first thing inside is not a comment
      // `<body>` may be omitted if first thing inside is not space, comment, `<meta>`, `<link>`,
      //   `<script>`, `<style>`, or `<template>`
      if (optionalStartTag === 'html' || (optionalStartTag === 'body' && !/^\s/.test(effectiveText))) {
        removeStartTag();
      }
      optionalStartTag = '';
      // `</html>` or `</body>` may be omitted if not followed by comment
      // `</head>`, `</colgroup>`, or `</caption>` may be omitted if not followed by space or
      //   comment
      if (optionalEndTagEmitted && (compactElements.has(optionalEndTag) || (looseElements.has(optionalEndTag) && !/^\s/.test(effectiveText)))) {
        removeEndTag();
        // The tag is gone from the buffer, so nothing is left to omit later
        optionalEndTag = '';
        optionalEndTagEmitted = false;
      }
      // Whitespace-only text doesn’t prevent omission of the pending end tag: It’s either
      // collapsed away, or kept in place while the tag alone is dropped—except for
      // `</head>`, `</colgroup>`, and `</caption>`, which may not be followed by space.
      // Only ASCII whitespace counts, as no-break space and friends are content
      // https://html.spec.whatwg.org/multipage/syntax.html#optional-tags
      if (!RE_WS_ONLY.test(text) || (keepsWhitespace() && looseElements.has(optionalEndTag))) {
        optionalEndTag = '';
        optionalEndTagEmitted = false;
      }
    }
    charsPrevTag = isAllWhitespace(text) ? textPrevTag : 'comment';
    const rawText = Boolean(text) && holdsRawText();
    if (text) {
      textVerbatim = rawText || stackNoTrimWhitespace.length > 0;
    }
    if (text && options.insideSVG && options.minifySVG) {
      // SVGO reads XML, so text is escaped for it, while raw text, which XML cannot read as
      // HTML does (as in `foreignObject`), passes SVGO as a placeholder
      if (!rawText) {
        text = escapeXML(text);
      } else if (text.indexOf('&') !== -1 || text.indexOf('<') !== -1 || text.indexOf(']]>') !== -1) {
        uidSVGRawText ||= uniqueId(value);
        svgRawTexts.push(text);
        text = '/*!' + uidSVGRawText + (svgRawTexts.length - 1) + '*/';
      }
    } else if (text && (textForeign ? textForeignDecoded : options.decodeEntities && !rawText)) {
      // Escape every `&` that starts a character reference, legacy-named (without `;`) or not;
      // `&amp` needs no semicolon either
      // https://mathiasbynens.be/notes/ambiguous-ampersands
      if (text.indexOf('&') !== -1) {
        text = text.replace(RE_LEGACY_ENTITIES, '&amp$1');
      }
      if (text.indexOf('<') !== -1) {
        // Escapable raw text ends at its own end tag alone, so only that one needs escaping;
        // in foreign content the same element holds markup, where every `<` does
        const escapeLt = (textForeign ? undefined : RE_ESCAPE_LT_RAW_TEXT[currentTag]) ?? RE_ESCAPE_LT;
        text = text.replace(escapeLt, '&lt;');
      }
      if (text.indexOf('\r') !== -1) {
        text = text.replace(RE_CR, '&#13;');
      }
    } else if (text && textForeign && text.lastIndexOf('<![CDATA[') > text.lastIndexOf(']]>')) {
      // A CDATA section left open at the end of the input closes before the
      // end tags written after it
      text += ']]>';
    }
    if (uidPattern && options.collapseWhitespace && stackNoTrimWhitespace.length) {
      text = text.replace(/** @type {RegExp} */ (uidPattern), function (/** @type {string} */ match, /** @type {string} */ _prefix, /** @type {string} */ index) {
        return ignoredCustomMarkupChunks[+index]?.[0] ?? match;
      });
    }
    currentChars += text;
    if (text) {
      hasChars = true;
      markOpenElementFilled();
    }
    const followsRemoval = removed && Boolean(text) && !options.collapseWhitespace && !stackNoTrimWhitespace.length;
    if (transparentGapPending) {
      transparentGapPending = false;
      if (text) transparentGapIndex = buffer.length;
    }
    bufferPush(text, false);
    if (followsRemoval) {
      removeWhitespaceLine(buffer.length - 1);
    }
  }

  // Comment finalization (sync): Optional tags, `htmlmin:ignore` whitespace, buffer push
  function commentFinalize(/** @type {string} */ comment) {
    if (options.removeOptionalTags && comment) {
      if (uidIgnorePlaceholderPattern) {
        const match = uidIgnorePlaceholderPattern.exec(comment);
        if (match) {
          // UID placeholders represent real HTML content, not true HTML comments;
          // if there’s a pending optional end tag and the ignored content isn’t itself
          // a comment (which per the HTML spec prevents omission), resolve it now,
          // before the UID is pushed to the buffer
          const idx = +(match[1] ?? 0);
          const content = idx < ignoredMarkupChunks.length ? ignoredMarkupChunks[idx] : null;
          if (optionalEndTag && optionalEndTagEmitted && content != null && !/^\s*<!--/.test(content)) {
            const firstTagMatch = content.match(/^\s*<([a-zA-Z][^\s/>]*)/);
            const firstTagGroup = firstTagMatch?.[1] ?? '';
            const firstTag = firstTagGroup ? resolveName(firstTagGroup) : '';
            if (canRemovePrecedingTag(optionalEndTag, firstTag)) {
              removeEndTag();
            }
          }
        }
      }
      // Comments (real or placeholder) always suppress optional start tag omissions
      optionalStartTag = '';
      optionalEndTag = '';
      optionalEndTagEmitted = false;
    }

    // Whitespace between an element that doesn’t render and an `htmlmin:ignore` block
    // that starts with one depends on what lies before both
    if (options.collapseWhitespace && comment && uidIgnorePlaceholderPattern && !transparentDepth && !stackNoTrimWhitespace.length && buffer.length >= 2) {
      const prevText = buffer[buffer.length - 1] ?? '';
      const match = prevText && RE_WS_ONLY.test(prevText) && uidIgnorePlaceholderPattern.exec(comment);
      const firstTag = match ? RE_FIRST_HTML_TAG.exec(ignoredMarkupChunks[+(match[1] ?? 0)] ?? '')?.[1] : undefined;
      if (firstTag && inlineElementsTransparent.has(resolveName(firstTag)) && inlineElementsTransparentAfter.has(charsPrevTag)) {
        // Emptied first, as `precedesTransparentRun` stops at text
        buffer[buffer.length - 1] = '';
        if (transparentGapIndex === buffer.length - 1) transparentGapIndex = -1;
        buffer[buffer.length - 1] = options.conservativeCollapse || precedesTransparentRun(true) ? ' ' : '';
      }
    }
    // What an `htmlmin:ignore` block holds is unknown, so whitespace pending before it stays
    if (transparentGapIndex !== -1 && !transparentDepth && comment && uidIgnorePlaceholderPattern?.test(comment)) {
      settleTransparentGap(true);
    }

    // Optimize whitespace collapsing between consecutive `htmlmin:ignore` placeholder comments
    if (options.collapseWhitespace && comment && uidIgnorePlaceholderPattern) {
      if (uidIgnorePlaceholderPattern.test(comment)) {
        // Check if previous buffer items are: [ignore-placeholder, whitespace-only text]
        if (buffer.length >= 2) {
          const prevText = buffer[buffer.length - 1];
          const prevComment = buffer[buffer.length - 2];

          if (prevText && RE_WHITESPACE_ONLY.test(prevText) && prevComment && uidIgnorePlaceholderPattern.test(prevComment)) {
            const currentMatch = comment.match(uidIgnorePlaceholderPattern);
            const prevMatch = prevComment.match(uidIgnorePlaceholderPattern);

            if (currentMatch && prevMatch) {
              const currentIndex = +(currentMatch[1] ?? 0);
              const prevIndex = +(prevMatch[1] ?? 0);

              if (currentIndex < ignoredMarkupChunks.length && prevIndex < ignoredMarkupChunks.length) {
                const currentContent = ignoredMarkupChunks[currentIndex];
                const prevContent = ignoredMarkupChunks[prevIndex];

                // Only collapse whitespace if both blocks contain HTML (start with `<`)
                // Don’t collapse if either contains plain text, as that would change meaning
                if (currentContent && prevContent && /^\s*</.test(currentContent) && /^\s*</.test(prevContent)) {
                  const currentTagMatch = currentContent.match(RE_FIRST_HTML_TAG);
                  const prevTagMatch = prevContent.match(RE_FIRST_HTML_TAG);
                  // HTML comments are invisible (no block/inline nature), treat as non-inline
                  const prevIsHtmlComment = !prevTagMatch && RE_HTML_COMMENT_START.test(prevContent);
                  const currentIsHtmlComment = !currentTagMatch && RE_HTML_COMMENT_START.test(currentContent);
                  // Closing tags (e.g., `</div>`)—inline-ness determines whether to collapse
                  const prevClosingTagMatch = !prevTagMatch && RE_CLOSING_TAG_START.exec(prevContent);
                  const currentClosingTagMatch = !currentTagMatch && RE_CLOSING_TAG_START.exec(currentContent);

                  // Collapse if both sides are element/closing tags or HTML
                  // comments, and neither is inline
                  if ((currentTagMatch || currentIsHtmlComment || currentClosingTagMatch) &&
                      (prevTagMatch || prevIsHtmlComment || prevClosingTagMatch)) {
                    const currentTagName = currentTagMatch ? resolveName(currentTagMatch[1] ?? '')
                      : currentClosingTagMatch ? resolveName(currentClosingTagMatch[1] ?? '') : null;
                    const prevTagName = prevTagMatch ? resolveName(prevTagMatch[1] ?? '')
                      : prevClosingTagMatch ? resolveName(prevClosingTagMatch[1] ?? '') : null;

                    // Don’t collapse between inline elements (HTML comments count as non-inline)
                    if (!inlineElements.has(currentTagName ?? '') && !inlineElements.has(prevTagName ?? '')) {
                      let collapsedText = prevText;

                      if (!stackNoTrimWhitespace.length && !stackNoCollapseWhitespace.length) {
                        // Not in pre or other no-collapse context
                        if (prevText.includes('\xA0')) {
                          // No-break spaces are content, so every one of them survives in place;
                          // the ASCII whitespace around them collapses as it would anywhere else
                          collapsedText = collapseWhitespace(prevText, options, true, true, true);
                        } else if (options.preserveLineBreaks && /[\n\r]/.test(prevText)) {
                          // Preserve line break as single newline
                          collapsedText = '\n';
                        } else if (options.conservativeCollapse) {
                          // Conservative mode: Keep single space
                          collapsedText = ' ';
                        } else {
                          // Aggressive mode: Remove all whitespace
                          collapsedText = '';
                        }
                      }

                      buffer[buffer.length - 1] = collapsedText;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    bufferPush(comment, false);
  }

  // Inline scripts minified as the parse reaches them run one at a time; dispatching them all up
  // front lets the minifier overlap the work. Bodies are matched by exact content, so one the parse
  // asks for in another form misses and takes the original path.
  /** @type {Map<string, Promise<string>> | null} */
  let jsPrewarmed = null;
  if (options.parallelJS && options.minifyJS !== identity && !options.processScripts?.length) {
    const bodies = extractScriptBodies(value);
    if (bodies.length > 1) {
      jsPrewarmed = new Map();
      // `collapseWhitespace` reaches script bodies through the whole-document pass above,
      // so the parse sees them trimmed; other whitespace modes leave them as they are
      const trims = Boolean(options.collapseWhitespace) &&
        !options.conservativeCollapse && !options.preserveLineBreaks;
      for (const { code, isModule } of bodies) {
        const body = trims ? code.trim() : code;
        const key = (isModule ? 'm|' : '|') + body;
        if (jsPrewarmed.has(key)) {
          continue;
        }
        const pending = Promise.resolve(options.minifyJS(body, false, isModule));
        // The awaiting consumer reports the failure; a body the parse never asks for
        // would not have been minified at all, so its failure is not ours to raise
        pending.catch(() => {});
        jsPrewarmed.set(key, pending);
      }
    }
  }

  // Writes out a start tag for the `start` handler—right away, or once attribute values
  // that need asynchronous work (lazy module imports, minified URLs) resolve
  /**
   * @param {Array<{name: string, value: string | undefined, attr: HTMLAttribute} | undefined>} normalizedAttrs
   * @param {string} tag
   * @param {boolean} unary
   * @param {boolean} autoGenerated
   * @param {boolean | undefined} fragmentJoinsTag
   * @param {string | boolean | undefined} hasUnarySlash
   * @param {boolean | undefined} optional
   * @param {ProcessedOptions | null} restoreOptions - Context a unary tag pushed, or null
   */
  function emitStartTag(normalizedAttrs, tag, unary, autoGenerated, fragmentJoinsTag, hasUnarySlash, optional, restoreOptions) {
    // Find the last kept attribute, then emit in order, with no intermediate array
    let lastKeptIndex = -1;
    for (let i = normalizedAttrs.length - 1; i >= 0; i--) {
      if (normalizedAttrs[i]) {
        lastKeptIndex = i;
        break;
      }
    }
    // Without `maxLineLength`, a start tag is one buffer entry rather than one per attribute,
    // which keeps the buffer and the final join small (lines only break between entries);
    // the loop is written out per case, as a check per attribute measurably slows it down
    let tagText = '';
    if (lastKeptIndex !== -1) {
      if (!bufferTags) {
        tagText = fragmentJoinsTag ? '' : ' ';
        for (let i = 0; i <= lastKeptIndex; i++) {
          const normalizedAttr = normalizedAttrs[i];
          if (normalizedAttr) {
            if (uidAttr && normalizedAttr.name.includes(uidAttr)) {
              markTagFragments(normalizedAttr.name);
            }
            tagText += buildAttr(normalizedAttr, hasUnarySlash, options, i === lastKeptIndex, uidAttr);
          }
        }
      } else {
        if (!fragmentJoinsTag) {
          bufferPush(' ', true);
        }
        for (let i = 0; i <= lastKeptIndex; i++) {
          const normalizedAttr = normalizedAttrs[i];
          if (normalizedAttr) {
            if (uidAttr && normalizedAttr.name.includes(uidAttr)) {
              markTagFragments(normalizedAttr.name);
            }
            const builtAttr = buildAttr(normalizedAttr, hasUnarySlash, options, i === lastKeptIndex, uidAttr);
            // One entry with the tag name, so that no line break can come between them
            if (i === 0 && fragmentJoinsTag) {
              buffer[buffer.length - 1] += builtAttr;
            } else {
              bufferPush(builtAttr, true);
            }
          }
        }
      }
    } else if (optional && optionalStartTags.has(tag)) {
      // Start tag must never be omitted if it has any attributes
      optionalStartTag = tag;
    }

    buffer[buffer.length - 1] += tagText + (hasUnarySlash ? '/' : '') + '>';

    impliedStartTag = autoGenerated && !options.includeAutoGeneratedTags ? tag : '';
    if (impliedStartTag) {
      removeStartTag();
      optionalStartTag = '';
      currentTag = '';
    }

    // `end` restores what a start tag pushed, and a unary tag never reaches it
    if (restoreOptions) {
      options = restoreOptions;
    }

    // What a unary tag holds ends with the tag, so no text can belong to it
    if (unary) {
      currentTag = '';
    }
  }

  // SVG subtree capture: When SVGO is active, record buffer positions for post-processing
  /** @type {Array<{start: number, end: number}>} */
  const svgBlocks = [];
  let svgBufferStartIndex = -1;
  let svgDepth = 0;
  // HTML raw text in an SVG block, which XML cannot read as HTML does,
  // passes SVGO as a placeholder—a comment, as SVGO minifies `style` elements
  // wherever they are
  /** @type {string[]} */
  const svgRawTexts = [];
  let uidSVGRawText = '';

  // One-time probe: If the input contains no SVG/MathML elements and the call
  // isn’t already inside foreign content (recursive calls inherit options),
  // the per-tag foreign-content handling in `start`/`end` can be skipped
  const hasForeignContext = Boolean(options.insideForeignContent) || RE_FOREIGN_ELEMENT_PROBE.test(value);

  const parser = new HTMLParser(value, {
    partialMarkup: partialMarkup ?? options.partialMarkup,
    // The short doctype makes the output no-quirks, so the input is read as such
    noQuirksMode: options.useShortDoctype,
    continueOnParseError: options.continueOnParseError,
    // Recovered errors would have aborted without the option, so they are worth knowing about
    parseError: options.continueOnParseError && options.log !== identity
      ? (/** @type {string} */ message) => options.log('Warning: ' + message)
      : undefined,
    customAttrAssign: options.customAttrAssign,
    customAttrSurround: options.customAttrSurround,
    // Compute `nextTag` only when whitespace collapse features require it
    wantsNextTag: !!(options.collapseWhitespace || options.collapseInlineTagWhitespace || options.conservativeCollapse),
    // `keepClosingSlash` calls the slash meaningful, which decides how the input is read as well
    selfClosingSlash: options.keepClosingSlash,

    start: function (/** @type {string} */ tag, /** @type {HTMLAttribute[]} */ attrs, /** @type {boolean} */ unary, /** @type {string} */ unarySlash, /** @type {boolean} */ autoGenerated) {
      // `lowerTag` stays '' when no foreign content is around—the SVG/MathML
      // checks below can then never match, and no per-tag lowercasing is needed
      let lowerTag = '';
      let useNameParentForTag = false;
      // The context the start tag sits in, which the branches below leave behind
      const optionsParent = options;
      let pushedContext = false;
      if (hasForeignContext) {
        lowerTag = tag.toLowerCase();
        if (lowerTag === 'svg' || lowerTag === 'math') {
          if (lowerTag === 'math' && options.documentState) {
            options.documentState.hasMathML = true;
          }
          // Preserve the surrounding HTML context’s slash handling so
          // `foreignObject`/`annotation-xml` can restore it
          const keepClosingSlashHTML = Boolean(options.keepClosingSlash);
          options = Object.create(options);
          // SVGO reads an SVG block whole, nested MathML included, so what the
          // block is stays true inside it
          options.insideSVG = lowerTag === 'svg' || Boolean(options.insideSVG);
          // XML reads names as written, so wherever SVGO reads, they are written the way HTML reads
          // them (`viewbox` as `viewBox`), and attributes differing only in case are one attribute
          const readBySVGO = options.insideSVG && Boolean(options.minifySVG);
          options.caseSensitive = !readBySVGO;
          options.keepClosingSlash = true;
          options.name = readBySVGO ? nameForeign : identity;
          options.keepClosingSlashHTML = keepClosingSlashHTML;
          options.insideForeignContent = true;
          options.namespaceForeign = lowerTag;
          // Disable HTML-specific options that produce invalid XML:
          // SVG with `minifySVG` enabled is passed to SVGO, which requires valid XML input;
          // MathML is never processed by SVGO, so these restrictions never apply to it
          if (lowerTag === 'svg' && options.minifySVG) {
            options.removeAttributeQuotes = false;
            // Text and attribute values are decoded as HTML reads them, for transforms to read
            // them so, too, and then escaped for XML (see `escapeXML`) rather than for HTML
            options.decodeEntities = true;
            // Omitting a start and end tag both would keep the block well-formed, which this misses
            options.removeOptionalTags = false;
            options.collapseBooleanAttributes = false;
            options.collapseEmptyAttributes = false;
            options.includeAutoGeneratedTags = true;
          }
          options.removeTagWhitespace = false;
          pushedContext = true;
        }
        // `foreignObject` in SVG and `annotation-xml` in MathML contain HTML content
        // (the element itself is in SVG/MathML namespace, only its children are HTML);
        // a repeated attribute is dropped after the first, so the first `encoding` decides
        if (options.insideForeignContent && (lowerTag === 'foreignobject' ||
            (lowerTag === 'annotation-xml' && RE_HTML_ENCODING.test(
              attrs.find((/** @type {HTMLAttribute} */ a) => a.name.toLowerCase() === 'encoding')?.value ?? '')))) {
          const nameParent = options.name;
          options = Object.create(options);
          options.caseSensitive = false;
          // What the parser read the slash as, so that the two agree here as they do in HTML
          options.keepClosingSlash = options.keepClosingSlashHTML ?? false;
          options.nameParent = nameParent; // Preserve for the element tag itself
          options.name = lowercase;
          options.insideForeignContent = false;
          // Note: `removeAttributeQuotes` and `removeTagWhitespace` stay disabled,
          // and values stay escaped for XML (inherited from SVG context), because
          // the entire SVG block must be valid XML for SVGO processing
          useNameParentForTag = true;
          pushedContext = true;
        }
        if (options.selfCloseForeignElements && options.insideForeignContent && !unary) {
          enterForeignScope(lowerTag);
        }
      }
      // `nameParent` is set whenever `useNameParentForTag` is; the extra check narrows the type
      const nameTag = useNameParentForTag && options.nameParent ? options.nameParent : options.name;
      const tagSource = tag;
      tag = nameTag(tag);
      // HTML names are written as in the source under `caseSensitive`, foreign ones as named anyway
      const tagOut = namesAsWritten && nameTag === lowercase ? tagSource : tag;
      if (tag === 'meta' && options.removeRedundantAttributes) {
        deduplicateAttributes(attrs, Boolean(options.caseSensitive));
        // As if not written
        if (isMetaWithoutEffect(attrs, markers)) {
          removed = true;
          return undefined;
        }
        replaceContentTypePragma(attrs, markers);
      }
      currentTag = tag;
      charsPrevTag = tag;
      if (!inlineTextSet.has(tag)) {
        currentChars = '';
      }
      hasChars = false;
      currentAttrs = attrs;

      let optional = options.removeOptionalTags;
      if (optional) {
        const htmlTag = htmlElements.has(tag);
        // `<html>` may be omitted if first thing inside is not a comment
        // `<head>` may be omitted if first thing inside is an element
        // `<body>` may be omitted if first thing inside is not space, comment, `<meta>`, `<link>`,
        //   `<script>`, `<style>`, or `<template>`
        // `<colgroup>` may be omitted if first thing inside is `<col>`
        // `<tbody>` may be omitted if first thing inside is `<tr>`
        if (htmlTag && canRemoveParentTag(optionalStartTag, tag)) {
          removeStartTag();
        }
        optionalStartTag = '';
        // End-tag-followed-by-start-tag omission rules
        // Outside no-quirks mode, `table` doesn’t (or may not) close a `p`
        if (htmlTag && canRemovePrecedingTag(optionalEndTag, tag) && (tableClosesP || optionalEndTag !== 'p' || tag !== 'table')) {
          // Only a start tag that gets written can stand in for the end tag
          if (optionalEndTagEmitted && (!autoGenerated || options.includeAutoGeneratedTags)) {
            removeEndTag();
          }
          // `<colgroup>` cannot be omitted if preceding `</colgroup>` is omitted
          // `<tbody>` cannot be omitted if preceding `</tbody>`, `</thead>`, or `</tfoot>` is
          //   omitted
          optional = !isStartTagMandatory(optionalEndTag, tag);
        }
        optionalEndTag = '';
        optionalEndTagEmitted = false;
      }

      // Set whitespace flags for nested tags (e.g., `<code>` within a `<pre>`); verbatim
      // whitespace is tracked without `collapseWhitespace` too, as `removeWhitespaceLine` spares it
      if (options.collapseWhitespace && !stackNoTrimWhitespace.length) {
        squashTrailingWhitespace(tag);
      }
      if (options.collapseWhitespace && !unary && inlineElementsTransparent.has(tag)) {
        transparentDepth++;
      }
      if (!unary) {
        if (!canTrimWhitespace(tag, tagOut, attrs) || stackNoTrimWhitespace.length) {
          stackNoTrimWhitespace.push(tag);
          if (tag === 'pre' || tag === 'textarea') preTextareaDepth++;
        }
        if (options.collapseWhitespace && (!canCollapseWhitespace(tag, tagOut, attrs) || stackNoCollapseWhitespace.length)) {
          stackNoCollapseWhitespace.push(tag);
        }
      }

      // Track SVG subtree for SVGO block processing
      if (lowerTag === 'svg' && options.minifySVG && !unary) {
        if (svgDepth === 0) {
          svgBufferStartIndex = buffer.length; // Record position before <svg> is pushed
        }
        svgDepth++;
      }

      const openTag = '<' + tagOut;
      // SVGO reads the whole SVG block as XML, where an element closes itself or not, so
      // every unary element in there is written with a slash
      const needsXMLSlash = unary && Boolean(options.insideSVG) && Boolean(options.minifySVG);
      const hasUnarySlash = needsXMLSlash || (unarySlash && (useNameParentForTag ? optionsParent : options).keepClosingSlash);

      bufferPush(openTag, true);

      if (options.removeEmptyElements) {
        if (unary) {
          markOpenElementFilled();
        } else {
          // A start tag not written can’t be removed with its element
          openElements.push({ tag, index: buffer.length - 1, empty: !autoGenerated || Boolean(options.includeAutoGeneratedTags) });
        }
      }

      const fragmentJoinsTag = uidAttrExactPattern ? joinFragmentAttrs(attrs) : false;
      // Whatever runs into the tag name has to stay first
      const tagFragment = fragmentJoinsTag ? attrs.shift() : undefined;

      // Duplicate attributes are invalid; per spec, the first one wins
      // https://html.spec.whatwg.org/multipage/parsing.html#attribute-name-state
      deduplicateAttributes(attrs, Boolean(options.caseSensitive));

      if (options.sortAttributes) {
        // By the time tags are processed, `createSortFns` has replaced any
        // truthy non-function value
        /** @type {(tag: string, attrs: HTMLAttribute[]) => void} */ (options.sortAttributes)(tagOut, attrs);
      }
      if (tagFragment) {
        attrs.unshift(tagFragment);
      }

      const attrResults = new Array(attrs.length);
      let anyThenable = false;
      for (let i = 0; i < attrs.length; i++) {
        const attr = /** @type {HTMLAttribute} */ (attrs[i]);
        const result = opaqueAttrs.has(attr)
          ? { name: attr.name, value: undefined, attr }
          : normalizeAttr(attr, attrs, tag, tagOut, options, minifyHTML, markers);
        if (!anyThenable && isThenable(result)) {
          anyThenable = true;
        }
        attrResults[i] = result;
      }
      // Only an attribute value that needs asynchronous work defers the write-out;
      // with none of those, the tag is written before the handler returns
      const restoreOptions = unary && pushedContext ? optionsParent : null;
      if (anyThenable) {
        return Promise.all(attrResults).then(resolved => {
          emitStartTag(resolved, tag, unary, autoGenerated, fragmentJoinsTag, hasUnarySlash, optional, restoreOptions);
        });
      }
      emitStartTag(/** @type {Array<{name: string, value: string | undefined, attr: HTMLAttribute} | undefined>} */ (attrResults), tag, unary, autoGenerated, fragmentJoinsTag, hasUnarySlash, optional, restoreOptions);
      return undefined;
    },
    end: function (/** @type {string} */ tag, /** @type {HTMLAttribute[]} */ attrs, /** @type {boolean} */ autoGenerated, /** @type {string | undefined} */ rest, /** @type {boolean | undefined} */ holdsTable) {
      // As in `start`: `lowerTag` stays '' when no foreign content is around
      let lowerTag = '';
      // Named as the start tag was: an `svg` or `math` element in its own context,
      // a `foreignObject` or `annotation-xml` element in its parent’s
      let name = options.name;
      // Whether the element is SVG or MathML, which a slash can close, and SVGO, if it
      // reads the element, writes so anyway
      let selfCloses = Boolean(options.selfCloseForeignElements) && hasForeignContext &&
        !(options.insideSVG && options.minifySVG);
      if (hasForeignContext) {
        lowerTag = tag.toLowerCase();
        // An integration point is named in its parent’s context, which it opened one inside of
        selfCloses &&= Boolean(options.insideForeignContent) || ((lowerTag === 'foreignobject' || lowerTag === 'annotation-xml') &&
          Boolean(Object.getPrototypeOf(options).insideForeignContent));
        if (foreignScopes.length && !leaveForeignScope(lowerTag)) {
          selfCloses = false;
        }
        // Restore parent context when exiting SVG/MathML or HTML-in-foreign-content elements
        if (lowerTag === 'svg' || lowerTag === 'math') {
          options = Object.getPrototypeOf(options);
        } else if ((lowerTag === 'foreignobject' || lowerTag === 'annotation-xml') &&
                   !options.insideForeignContent && Object.getPrototypeOf(options).insideForeignContent) {
          options = Object.getPrototypeOf(options);
          name = options.name;
        }
      }
      const tagSource = tag;
      tag = name(tag);
      // As in `start`
      const tagOut = namesAsWritten && name === lowercase ? tagSource : tag;
      let endTagText = '</' + tagOut + '>';
      // Custom fragments after the name are kept, next to it if they were in the source
      if (rest && uidAttr && rest.includes(uidAttr)) {
        markTagFragments(rest);
        const uidMatch = /** @type {RegExp} */ (uidAttrLeadingPattern).exec(rest);
        const joinsTag = uidMatch !== null && rest.startsWith('\t' + uidAttr) &&
          ignoredCustomMarkupChunks[+(uidMatch[1] ?? 0)]?.[1] === '';
        // Anything else an end tag holds is dropped, as without fragments
        const marker = uidAttr;
        const fragments = Array.from(rest.matchAll(/** @type {RegExp} */ (uidPattern)), uid => marker + (uid[2] ?? '') + marker);
        endTagText = '</' + tagOut + (joinsTag ? '' : ' ') + fragments.join(' ') + '>';
        // Which a slash would drop
        selfCloses = false;
      }

      const insideNoTrim = stackNoTrimWhitespace.length > 0;
      let closesNoTrim = false;
      if (stackNoTrimWhitespace.length) {
        if (tag === stackNoTrimWhitespace[stackNoTrimWhitespace.length - 1]) {
          if (tag === 'pre' || tag === 'textarea') preTextareaDepth--;
          stackNoTrimWhitespace.pop();
          closesNoTrim = !stackNoTrimWhitespace.length;
        }
      } else if (options.collapseWhitespace) {
        squashTrailingWhitespace('/' + tag);
      }
      if (transparentDepth && inlineElementsTransparent.has(tag)) {
        transparentDepth--;
      }
      let closesNoCollapse = false;
      if (stackNoCollapseWhitespace.length &&
          tag === stackNoCollapseWhitespace[stackNoCollapseWhitespace.length - 1]) {
        stackNoCollapseWhitespace.pop();
        closesNoCollapse = !stackNoCollapseWhitespace.length;
      }

      const endsImpliedStart = !autoGenerated && impliedStartTag === tag;
      // A `p` that holds a `table` while the mode is unknown needs its end tag as written: One
      // after the `table` that the source lacks would be stray in no-quirks mode, and one that it
      // has, closing the `p` in quirks mode, would be missed there
      const skipsEndTag = autoGenerated && (!options.includeAutoGeneratedTags || Boolean(holdsTable));
      impliedStartTag = '';

      let isElementEmpty = false;
      if (tag === currentTag) {
        currentTag = '';
        isElementEmpty = !hasChars;
      }
      selfCloses &&= isElementEmpty;
      // A stray end tag has no open element of its own
      const openElement = options.removeEmptyElements && openElements[openElements.length - 1]?.tag === tag ? openElements.pop() : undefined;
      // Emptied by removing what it held, as long as its start tag is still the last one written
      const isElementEmptied = !isElementEmpty && Boolean(openElement?.empty) && lastStartTagIndex() === openElement?.index;

      if (options.removeOptionalTags) {
        // `<html>`, `<head>`, or `<body>` may be omitted if the element is empty
        if (isElementEmpty && topLevelElements.has(optionalStartTag)) {
          removeStartTag();
        }
        optionalStartTag = '';
        // `</html>` or `</body>` may be omitted if not followed by comment
        // `</head>` may be omitted if not followed by space or comment
        // `</p>` may be omitted if no more content in parent, as long as the parent’s end tag
        //   closes the `p` in browsers (`pClosingParents`)
        // Except for `</dt>` or `</thead>`, end tags may be omitted if no more content in parent
        // https://html.spec.whatwg.org/multipage/syntax.html#optional-tags
        if (tag && optionalEndTag && optionalEndTagEmitted && !trailingElements.has(optionalEndTag) && (optionalEndTag !== 'p' || pClosingParents.has(tag))) {
          removeEndTag(insideNoTrim);
        }
        optionalEndTag = optionalEndTags.has(tag) && !endsImpliedStart && !holdsTable ? tag : '';
        optionalEndTagEmitted = true;
      }

      let isElementRemoved = false;
      // A formatting element closed by a block is reopened after it by browsers, so it has to stay
      if (options.removeEmptyElements && (isElementEmpty || isElementEmptied) && !options.insideForeignContent && canRemoveElement(tag, attrs) &&
          !(autoGenerated && formattingElements.has(tag))) {
        let preserve = false;
        if (removeEmptyElementsExcept.length) {
          const normalizedAttrs = attrs.map((/** @type {HTMLAttribute} */ attr) => ({ ...attr, name: resolveName(attr.name) }));
          preserve = shouldPreserveEmptyElement(tag, normalizedAttrs, removeEmptyElementsExcept);
        }

        if (!preserve) {
          removeStartTag();
          isElementRemoved = true;
          optionalStartTag = '';
          optionalEndTag = '';
          optionalEndTagEmitted = false;
        } else {
          // Preserve the element—add closing tag
          if (skipsEndTag) {
            optionalEndTagEmitted = false;
          } else {
            bufferPush(endTagText, true);
          }
          charsPrevTag = '/' + tag;
          if (!inlineElements.has(tag)) {
            currentChars = '';
          } else if (isElementEmpty) {
            currentChars += '|';
          }
        }
      } else {
        if (skipsEndTag) {
          optionalEndTagEmitted = false;
        } else if (!selfCloses || !closeLastStartTag()) {
          bufferPush(endTagText, true);
        }
        charsPrevTag = '/' + tag;
        if (!inlineElements.has(tag)) {
          currentChars = '';
        } else if (isElementEmpty) {
          currentChars += '|';
        }
      }

      if (closesNoTrim && !isElementRemoved) {
        noTrimEndIndex = buffer.length - 1;
      }
      if (closesNoCollapse && !isElementRemoved) {
        noCollapseEndIndex = buffer.length - 1;
      }

      // A kept element fills the one it sits in
      if (openElement && !isElementRemoved) {
        markOpenElementFilled();
      }

      // SVG subtree capture: Record end position for post-processing with SVGO
      if (lowerTag === 'svg' && options.minifySVG && svgDepth > 0) {
        svgDepth--;
        if (svgDepth === 0 && svgBufferStartIndex >= 0) {
          svgBlocks.push({ start: svgBufferStartIndex, end: buffer.length });
          svgBufferStartIndex = -1;
        }
      }
    },
    chars: function (/** @type {string} */ text, /** @type {string} */ prevTag, /** @type {string} */ nextTag, /** @type {HTMLAttribute[]} */ prevAttrs, /** @type {HTMLAttribute[]} */ nextAttrs, /** @type {boolean} */ source) {
      // Publish this node’s context for the `charsCollapse`/`charsFinalize` phases
      textPrevTag = prevTag === '' ? 'comment' : prevTag;
      textNextTag = nextTag === '' ? 'comment' : nextTag;
      textPrevAttrs = prevAttrs || [];
      textNextAttrs = nextAttrs || [];

      // Whether this text node needs any async work. In foreign content, text reads references
      // and CDATA sections, and `script` and `style` hold markup, so their text is a source only
      // where it is all they hold (and in SVG, where they run and apply)
      const foreign = Boolean(options.insideForeignContent);
      textForeign = foreign;
      const holdsSource = !foreign || Boolean(source);
      const needsProcessScript = holdsSource && specialContentElements.has(currentTag) && (options.processScripts || (options.minifyJSON && currentTag === 'script' && hasJsonScriptType(currentAttrs)));
      const needsMinifyJS = holdsSource && options.minifyJS !== identity && isExecutableScript(currentTag, currentAttrs);
      const isModuleScript = needsMinifyJS && currentAttrs.some(
        a => a.name.toLowerCase() === 'type' && (a.value ?? '').trim().toLowerCase() === 'module'
      );
      const needsMinifyCSS = holdsSource && options.minifyCSS !== identity && isStyleElement(currentTag, currentAttrs);
      textForeignDecoded = foreign && Boolean(options.decodeEntities || needsProcessScript || needsMinifyJS || needsMinifyCSS);
      const needsDecode = Boolean(text) && (foreign
        ? textForeignDecoded && (text.indexOf('&') !== -1 || text.indexOf('<![CDATA[') !== -1)
        : options.decodeEntities && text.indexOf('&') !== -1 && !holdsRawText());

      // Fast path: All work is sync—skip async machinery (decoding counts
      // once `entities` has loaded)
      if ((!needsDecode || decodeHTMLFn) && !needsProcessScript && !needsMinifyJS && !needsMinifyCSS) {
        if (needsDecode && decodeHTMLFn) {
          text = foreign ? decodeForeignText(text, decodeHTMLFn) : decodeHTMLFn(text);
        }
        charsFinalize(charsCollapse(text));
        return;
      }

      // Slow path: At least one async step required
      return (async () => {
        if (needsDecode) {
          const decode = /** @type {(text: string) => string} */ (await getDecodeHTML());
          text = foreign ? decodeForeignText(text, decode) : decode(text);
        }
        text = charsCollapse(text);
        if (needsProcessScript) {
          text = await processScript(text, options, currentTag, currentAttrs, minifyHTML);
        }
        if (needsMinifyJS) {
          const prewarmed = jsPrewarmed?.get((isModuleScript ? 'm|' : '|') + text);
          text = prewarmed ? await prewarmed : await options.minifyJS(text, false, isModuleScript);
        }
        if (needsMinifyCSS) {
          text = await options.minifyCSS(text, undefined, options.cssContext);
          // Minified CSS may hold what its escapes spelled, which must not end the element; `\3c `
          // reads as `<` in strings and URLs, where alone it can be (custom minifiers may return
          // other than strings)
          if (!foreign && typeof text === 'string') text = text.replace(RE_STYLE_END, '\\3c ');
        }
        charsFinalize(text);
      })();
    },
    // `markup` is the comment as written, where it is to stay that way (`<? x>`)
    comment: function (/** @type {string} */ text, /** @type {boolean} */ nonStandard, /** @type {string | undefined} */ markup) {
      const prefix = nonStandard ? '<!' : '<!--';
      const suffix = nonStandard ? '>' : '-->';

      if (options.removeComments && !isIgnoredComment(text, options)) {
        text = '';
        removed = true;
      } else {
        text = markup ?? prefix + text + suffix;
      }
      commentFinalize(text);
    },
    // Kept as written, as content may be inserted at one (`<template for>`)
    processingInstruction: function (/** @type {string} */ text) {
      hasChars = true;
      markOpenElementFilled();
      commentFinalize(text);
    },
    strayEnd: function () {
      removed = true;
    },
    doctype: function (/** @type {string} */ doctype, /** @type {boolean} */ noQuirksMode) {
      tableClosesP = noQuirksMode;
      bufferPush(options.useShortDoctype
        ? '<!doctype' +
        (options.removeTagWhitespace ? '' : ' ') + 'html>'
        : collapseWhitespaceAll(doctype), false);
    }
  });

  await parser.parse();

  // Nothing follows at the end, so pending whitespace goes (before SVG blocks shift the buffer)
  if (transparentGapIndex !== -1) {
    settleTransparentGap(Boolean(options.conservativeCollapse));
  }

  // Post-processing: Optimize SVG blocks with SVGO
  // Run all SVGO calls in parallel, then splice results in reverse to preserve indices
  const minifySVG = options.minifySVG;
  if (minifySVG && svgBlocks.length) {
    const optimized = await Promise.all(
      svgBlocks.map(({ start, end }) =>
        minifySVG(buffer.slice(start, end).join(''))
      )
    );
    for (let i = svgBlocks.length - 1; i >= 0; i--) {
      const block = svgBlocks[i];
      if (block) {
        buffer.splice(block.start, block.end - block.start, optimized[i] ?? '');
        bufferTags?.splice(block.start, block.end - block.start, false);
      }
    }
  }
  // Also where an SVG left open never reached SVGO
  if (svgRawTexts.length) {
    const pattern = new RegExp('/\\*!' + uidSVGRawText + '([0-9]+)\\*/', 'g');
    for (let i = 0; i < buffer.length; i++) {
      const segment = /** @type {string} */ (buffer[i]);
      if (segment.indexOf(uidSVGRawText) !== -1) {
        buffer[i] = segment.replace(pattern, (/** @type {string} */ match, /** @type {string} */ index) => svgRawTexts[+index] ?? match);
      }
    }
  }

  if (options.removeOptionalTags) {
    // `<html>` may be omitted if first thing inside is not a comment
    // `<head>` or `<body>` may be omitted if empty
    if (topLevelElements.has(optionalStartTag)) {
      removeStartTag();
    }
    // Except for `</dt>` or `</thead>`, end tags may be omitted if no more content in parent
    if (optionalEndTag && optionalEndTagEmitted && !trailingElements.has(optionalEndTag)) {
      removeEndTag();
    }
  }
  // Collapsing also trims whitespace before trailing inline end tags; trimming the output
  // catches what it leaves at either end, like a space after a removed leading comment
  if (options.collapseWhitespace) {
    squashTrailingWhitespace('br');
  }
  trimOutputWhitespace();

  return joinResultSegments(buffer, bufferTags ?? [], markers, options, uidPattern
    ? function (/** @type {string} */ str) {
      return str.replace(/** @type {RegExp} */ (uidPattern), function (/** @type {string} */ match, /** @type {string} */ prefix, /** @type {string} */ index, /** @type {string} */ suffix, /** @type {number} */ offset, /** @type {string} */ string) {
        const chunks = ignoredCustomMarkupChunks[+index];
        if (!chunks) {
          return match;
        }
        if (!options.collapseWhitespace) {
          // The fragment took the whitespace around it along, so other whitespace here was
          // written by the minifier (e.g., by sorting) and is needed where the fragment has none
          return (chunks[1] ? '' : prefix.replace(RE_TABS, '')) + chunks[0] + (chunks[2] ? '' : suffix.replace(RE_TABS, ''));
        }
        const leading = chunks[1] ?? '';
        const trailing = chunks[2] ?? '';
        const fragment = chunks[0].slice(leading.length, chunks[0].length - trailing.length);
        const inTag = customMarkupInTags.has(+index);
        const keep = inTag || customMarkupInCode.has(+index) || !options.trimCustomFragments;
        // The padding tabs are whitespace to the minifier, so where one is gone, the
        // minifier removed the whitespace, which makes it safe to trim
        const trimLeading = !keep && prefix === '';
        const trimTrailing = inTag ? string.charCodeAt(offset + match.length) === 62 /* > */ : !keep && suffix === '';
        return restoreFragmentSide(prefix.replace(RE_TABS, '') + leading, trimLeading, true) +
          fragment +
          restoreFragmentSide(suffix.replace(RE_TABS, '') + trailing, trimTrailing, false);
      });
    }
    : identity, uidIgnore
    ? function (/** @type {string} */ str) {
      return str.replace(new RegExp('<!--' + uidIgnore + '([0-9]+)-->', 'g'), function (/** @type {string} */ _match, /** @type {string} */ index) {
        return ignoredMarkupChunks[+index] ?? '';
      });
    }
    : identity);
}

/**
 * @param {string[]} results
 * @param {boolean[]} resultTags Whether each result belongs to a start or end tag
 * @param {string[]} markers Custom fragment and `htmlmin:ignore` placeholder markers
 * @param {ProcessedOptions} options
 * @param {Function} restoreCustom
 * @param {Function} restoreIgnore
 */
function joinResultSegments(results, resultTags, markers, options, restoreCustom, restoreIgnore) {
  let str;
  const maxLineLength = options.maxLineLength;

  if (maxLineLength) {
    // Whitespace in tags is the only whitespace that can’t change the output, so lines break
    // there alone—in place of the space between attributes, or right before a tag’s `>`
    const noNewlinesBeforeTagClose = options.noNewlinesBeforeTagClose;
    /** @type {string[]} */
    const lines = [];
    let lineLength = 0;
    // Output since the last break opportunity, and what that opportunity is when not taken;
    // fragments are restored by chunk, as whitespace around them decides how they come back
    let chunk = '';
    /** @type {string | null} */
    let separator = null;
    const flush = (/** @type {string | null} */ nextSeparator) => {
      chunk = restoreIgnore(restoreCustom(chunk));
      const newline = chunk.indexOf('\n');
      const head = newline < 0 ? chunk.length : newline;
      // A line already too long gains nothing from moving a `>` that ends a line of its own
      const isUseless = separator === '' && head === 1 && lineLength > maxLineLength;
      if (separator !== null) {
        if (lineLength > 0 && lineLength + separator.length + head > maxLineLength && !isUseless) {
          lines.push('\n');
          lineLength = 0;
        } else if (separator) {
          lines.push(separator);
          lineLength += separator.length;
        }
      }
      lines.push(chunk);
      lineLength = newline < 0 ? lineLength + chunk.length : chunk.length - chunk.lastIndexOf('\n') - 1;
      chunk = '';
      separator = nextSeparator;
    };
    for (let index = 0; index < results.length; index++) {
      const result = results[index] ?? '';
      if (!resultTags[index]) {
        chunk += result;
      } else if (markers.length && markers.some(marker => result.includes(marker))) {
        // Whitespace next to a fragment stays as is, as it may belong to it
        if (!chunk && separator !== null) {
          chunk = separator;
          separator = null;
        }
        chunk += result;
      } else if (result.charCodeAt(result.length - 1) === 32 /* space */) {
        chunk += result.slice(0, -1);
        flush(' ');
      } else if (result.charCodeAt(result.length - 1) === 62 /* > */ &&
          result.charCodeAt(result.length - 2) !== 47 /* / */ &&
          !(noNewlinesBeforeTagClose && result.startsWith('</'))) {
        chunk += result.slice(0, -1);
        flush('');
        chunk = '>';
      } else {
        chunk += result;
      }
    }
    flush(null);
    str = lines.join('');
  } else {
    str = restoreIgnore(restoreCustom(results.join('')));
  }
  return options.collapseWhitespace ? collapseWhitespace(str, options, true, true) : str;
}

/**
 * Initialize minification caches with configurable sizes.
 *
 * Important behavior notes:
 * - Caches are created on the first `minify()` call and persist for the lifetime of the process
 * - Cache sizes are locked after first initialization—subsequent calls use the same caches
 *   even if different `cacheCSS`/`cacheJS`/`cacheSVG` options are provided
 * - Invalid values (NaN, Infinity, negative) fall back to the default size (500)
 */
/**
 * @param {MinifierOptions} options
 * @returns {{cssMinifyCache: LRU, jsMinifyCache: LRU, svgMinifyCache: LRU}}
 */
function initCaches(options) {
  if (!cssMinifyCache || !jsMinifyCache || !svgMinifyCache) {
    const defaultSize = 500;

    // Precedence: Options > env > default; non-finite and negative sizes fall back to the default
    const cacheSize = (/** @type {number | undefined} */ option, /** @type {string | undefined} */ envVar) => {
      const size = option !== undefined ? option : (envVar !== undefined ? Number(envVar) : defaultSize);
      return Number.isFinite(size) && size >= 0 ? Math.floor(size) : defaultSize;
    };

    cssMinifyCache = new LRU(cacheSize(options.cacheCSS, process.env.HMN_CACHE_CSS));
    jsMinifyCache = new LRU(cacheSize(options.cacheJS, process.env.HMN_CACHE_JS));
    svgMinifyCache = new LRU(cacheSize(options.cacheSVG, process.env.HMN_CACHE_SVG));
  }

  return { cssMinifyCache, jsMinifyCache, svgMinifyCache };
}

/**
 * Get hit/miss statistics for the CSS, JavaScript, and SVG minification caches.
 *
 * Each cache is created lazily on the first `minify()` call (see `initCaches`); before
 * that first call, or for a cache never exercised (e.g., `minifyCSS` disabled), its
 * entry reports all-zero stats.
 *
 * @returns {{ css: CacheStats, js: CacheStats, svg: CacheStats }}
 */
export function getCacheStats() {
  return {
    css: cacheStatsOrEmpty(cssMinifyCache),
    js: cacheStatsOrEmpty(jsMinifyCache),
    svg: cacheStatsOrEmpty(svgMinifyCache)
  };
}

// Memoized options processing: Batch runs pass one options object to many `minify()` calls, and
// processing it (regex parsing, closures, option signatures) is expensive. The cache is keyed on
// the object and checked against a deep snapshot, so mutating a reused object, nested values
// included, still triggers reprocessing. Each call works on a shallow copy, as `minifyHTML`
// reassigns top-level keys (wrapped minifiers, sorters, UID comment patterns) per call.
/** @type {MinifierOptions} */
const EMPTY_OPTIONS = {};
/** @type {WeakMap<object, {snapshot: unknown, processed: ProcessedOptions}>} */
const processedOptionsCache = new WeakMap();

// A “plain” value is an array or plain object, which the snapshot copies and
// compares structurally; anything else (functions, RegExps, class instances)
// is kept and compared by identity—a false mismatch merely reprocesses
/** @param {unknown} value */
function isPlainValue(value) {
  if (Array.isArray(value)) return true;
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// Budget for `snapshotValue`: Bounds the work spent on pathological options
// objects; when the budget runs out, the object isn’t memoized and falls
// back to per-call processing
const SNAPSHOT_MAX_NODES = 1024;
const SNAPSHOT_UNSAFE = Symbol('snapshot-unsafe');
// Skipped memoization is fail-safe but silent—warn once per process
let snapshotBudgetWarned = false;

/**
 * @param {unknown} value
 * @param {{budget: number}} state
 * @returns {unknown} The copy, or `SNAPSHOT_UNSAFE` once the budget is exhausted
 */
function snapshotValue(value, state) {
  if (!isPlainValue(value)) return value;
  if (--state.budget < 0) return SNAPSHOT_UNSAFE;
  if (Array.isArray(value)) {
    const copy = new Array(value.length);
    for (let i = 0; i < value.length; i++) {
      const child = snapshotValue(value[i], state);
      if (child === SNAPSHOT_UNSAFE) return SNAPSHOT_UNSAFE;
      copy[i] = child;
    }
    return copy;
  }
  /** @type {Record<string, unknown>} */
  const copy = {};
  const source = /** @type {Record<string, unknown>} */ (value);
  for (const key of Object.keys(source)) {
    const child = snapshotValue(source[key], state);
    if (child === SNAPSHOT_UNSAFE) return SNAPSHOT_UNSAFE;
    copy[key] = child;
  }
  return copy;
}

/**
 * @param {unknown} snapshot
 * @param {unknown} current
 * @returns {boolean}
 */
function valueUnchanged(snapshot, current) {
  if (snapshot === current) return true;
  if (!isPlainValue(snapshot) || !isPlainValue(current)) return false;
  if (Array.isArray(snapshot)) {
    if (!Array.isArray(current) || snapshot.length !== current.length) return false;
    for (let i = 0; i < snapshot.length; i++) {
      if (!valueUnchanged(snapshot[i], current[i])) return false;
    }
    return true;
  }
  if (Array.isArray(current)) return false;
  const snapshotObj = /** @type {Record<string, unknown>} */ (snapshot);
  const currentObj = /** @type {Record<string, unknown>} */ (current);
  const snapshotKeys = Object.keys(snapshotObj);
  if (snapshotKeys.length !== Object.keys(currentObj).length) return false;
  for (const key of snapshotKeys) {
    if (!Object.hasOwn(currentObj, key) || !valueUnchanged(snapshotObj[key], currentObj[key])) {
      return false;
    }
  }
  return true;
}

/**
 * @param {string} value
 * @param {MinifierOptions} [options]
 * @returns {Promise<string>}
 */
export const minify = async function (value, options) {
  const start = Date.now();

  const inputOptions = options || EMPTY_OPTIONS;

  const caches = initCaches(inputOptions);

  // WeakMap keys must be objects
  const canMemoize = typeof inputOptions === 'object' && inputOptions !== null;
  const cached = canMemoize ? processedOptionsCache.get(inputOptions) : undefined;
  /** @type {ProcessedOptions} */
  let processedBase;
  // `valueUnchanged` needs no budget of its own: Recursion is bounded by the
  // stored snapshot, which is a finite tree of at most `SNAPSHOT_MAX_NODES`
  if (cached && valueUnchanged(cached.snapshot, inputOptions)) {
    processedBase = cached.processed;
  } else {
    processedBase = processOptions(inputOptions, {
      getLightningCSS,
      getTerser,
      getSwc,
      getSvgo,
      cssMinifyCache: caches.cssMinifyCache,
      jsMinifyCache: caches.jsMinifyCache,
      svgMinifyCache: caches.svgMinifyCache
    });
    if (canMemoize) {
      const snapshot = snapshotValue(inputOptions, { budget: SNAPSHOT_MAX_NODES });
      if (snapshot !== SNAPSHOT_UNSAFE) {
        processedOptionsCache.set(inputOptions, { snapshot, processed: processedBase });
      } else if (!snapshotBudgetWarned) {
        snapshotBudgetWarned = true;
        const warn = typeof inputOptions.log === 'function' ? inputOptions.log : console.warn;
        warn('HTML Minifier Next: Options object exceeds the memoization complexity limit; options will be processed on every call');
      }
    }
  }
  // Warnings are deduplicated per document, so the state has to live on the per-call
  // copy; the `minifyCSS` closure hangs off the memoized base, shared across calls
  /** @type {NonNullable<ProcessedOptions['cssContext']>} */
  const cssContext = { warned: new Set() };
  // What the parse finds out about the document for post-processing, sparing an output scan
  const documentState = { hasMathML: false };
  // Whether the document holds a `base` element, looked up in it on the first `target=_self`
  /** @type {NonNullable<ProcessedOptions['baseState']>} */
  const baseState = { hasBase: undefined, source: value };
  // Work on a shallow copy so per-call reassignments don’t reach the cached base. The
  // per-document state is part of the copy from the start, as properties added to it
  // later slow down every option lookup.
  const processedOptions = /** @type {ProcessedOptions} */ ({ ...processedBase, cssContext, documentState, baseState });

  // Unused-CSS removal needs the whole document’s symbols before the first `style` element is
  // minified, so they are collected upfront from the raw input—where there is a style sheet at all
  if (processedOptions.removeUnusedCSS && RE_STYLE_ELEMENT.test(value)) {
    Object.assign(cssContext, collectUsage(
      value,
      processedOptions.removeUnusedCSS.scripts,
      value.indexOf('&') !== -1
        ? /** @type {(text: string) => string} */ (await getDecodeHTML())
        : undefined
    ));
  }

  let result = await minifyHTML(value, processedOptions);

  if (processedOptions.mergeScripts) {
    result = mergeConsecutiveScripts(result, documentState.hasMathML);
  }

  processedOptions.log('minified in: ' + (Date.now() - start) + 'ms');
  return result;
};

export {
  presets,
  getPreset,
  getPresetNames
};

export default {
  minify,
  presets,
  getPreset,
  getPresetNames,
  getCacheStats
};