# Changelog

As of version 2.0.0, all notable changes to HTML Minifier Next (HMN) are documented in this file, which is (mostly) AI-generated and (always) human-edited. Dependency updates may or may not be called out specifically.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [9.1.4] - 2026-12-09

### Deprecated

* Sunset package: HTML Minifier Next is continued as [HTML Minifier](https://www.npmjs.com/package/html-minifier) ([source](https://github.com/j9t/html-minifier), [guidance to switch](https://meiert.com/blog/html-minifier-next-to-html-minifier/))

## [9.1.3] - 2026-12-01

### Fixed

* Fixed `minifyCSS` writing CSS escapes it decoded into markup that ends or leaves `style` elements, which allowed cross-site scripting where pages put untrusted values into CSS-escaped strings ([GHSA-82cr-xv6r-xmmx](https://github.com/j9t/html-minifier/security/advisories/GHSA-82cr-xv6r-xmmx)—thanks [@chrisdpurcell](https://github.com/chrisdpurcell))

## [9.1.2] - 2026-11-03

### Fixed

* Fixed two regular expression denial-of-service (ReDoS) issues ([GHSA-9wmg-23wv-h297](https://github.com/j9t/html-minifier-next/security/advisories/GHSA-9wmg-23wv-h297)—thanks [@aweiaaaaa](https://github.com/aweiaaaaa)), each causing quadratic (O(n²)) backtracking on the `minify()` path, now replaced by linear-time scans
* Fixed `decodeEntities` (and `minifyJS`, in event handler attributes) turning an escaped ampersand into one that starts a character reference, which changed the value browsers read (e.g., `title="&amp;copy b"` → `title="&copy b"`, read as “© b,” now kept; and in text, `&amp;#169` → `&#169`, now `&amp#169`)
* Fixed `decodeEntities` (and `minifyJS`, in event handler attributes) leaving character references without a semicolon in attributes undecoded where browsers decode them (e.g., `title="&copy b"`, now `title="© b"`)

## [9.1.1] - 2026-10-28

### Fixed

* Fixed `sortClassNames` joining a custom fragment that starts a class list to the class sorted before it when `collapseWhitespace` is off (e.g., `class="{{x}} b a"` → `class="a{{x}} b"`, now `class="a {{x}} b"`)
* Fixed `sortClassNames` leaving class names that look like comments (e.g., `<!--x-->`) out of its frequency count, which sorted them last

### Changed

* Added project reference to CLI `--help` output
* Extended the web demo’s “Show invisibles” view to mark runs of spaces and tabs within a line, bidi controls, and other Unicode whitespace and default-ignorable characters, with a higher-contrast highlight
* Refactored internals to remove dead code

## [9.1.0] - 2026-10-25

### Fixed

* Fixed a quoted attribute value longer than about 20 KB keeping repeated closing quotes (e.g., `href="…""`), which shorter values drop

### Changed

* Extended `removeRedundantAttributes` to remove additional attributes, `rel` keywords that repeat or that others imply, and `meta` elements without effect in current browsers
* Improved CLI progress to show the file total from the start, walking the input directory once instead of twice
* Changed `--zero` to use worker threads for large folders, as `--input-dir`/`--output-dir` does
* Refactored internals to remove duplicated and dead code

## [9.0.1] - 2026-10-20

### Changed

* Improved `sortAttributes` and `sortClassNames` performance
* Improved `removeUnusedCSS` performance
* Changed `minifyJS` to minify event handler attributes with SWC, too, when `engine` is `swc` (rather than always with Terser), for better performance

## [9.0.0] - 2026-10-18

### Fixed

* Fixed JSON minification changing values, as it serialized the parsed JSON: Large numbers lost precision (e.g., `12345678901234567890` became `12345678901234567000`), out-of-range numbers became `null`, `-0` became `0`, and duplicate keys were dropped; it now only removes whitespace between tokens and shortens escapes in strings

### Added

* Added `minifyJSON` (`--minify-json`), which minifies JSON script types (e.g., `application/ld+json`, `importmap`, `speculationrules`); included by the `comprehensive` preset

### Changed

* **BREAKING:** JSON is no longer minified by default (also not by the `conservative` preset); use `minifyJSON` (or the `comprehensive` preset)
* Improved `collapseAttributeWhitespace` performance
* Corrected the README on Lightning CSS `targets`
* Refactored tests: Split test/css+js.test.js into css.test.js, js.test.js, json.test.js, and caches.test.js, moving tests that combine options into options.test.js

## [8.11.0] - 2026-10-17

### Fixed

* Fixed `decodeEntities` decoding carriage return references (e.g., `&#13;`) into raw carriage returns (which HTML reads as line feeds), changing the text (e.g., in `pre` or in attribute values)
* Fixed `minifySVG` leaving SVG unminified (or failing under `continueOnMinifyError: false`) where it uses `xlink:` attributes without declaring the XLink namespace, which HTML needs not

### Added

* Added `selfCloseForeignElements`, which writes empty SVG and MathML elements as self-closing (e.g., `<path d="…"></path>` as `<path d="…"/>`); included by the `comprehensive` preset
* Added the removal of namespace declarations HTML reads anyway to `removeRedundantAttributes` (e.g., `xmlns="http://www.w3.org/2000/svg"` and `xmlns:xlink="http://www.w3.org/1999/xlink"` on inline SVG, or `xmlns="http://www.w3.org/1999/xhtml"` on `html`), also after SVGO under `minifySVG`; SVG taken from the page via `outerHTML` then lacks them, which `XMLSerializer` adds back
* Added SVG default values to `removeRedundantAttributes`, leaving alone presentation attributes (which inherit) and gradients, patterns, and filters referring to another (which take what they do not set from it)
* Added several additional default values to be handled with `removeRedundantAttributes`

### Changed

* CRLF and CR line breaks are now written as line feeds, as HTML reads them, except in markup within `htmlmin:ignore` and in custom fragments with whitespace padding them

## [8.10.8] - 2026-10-12

### Changed

* Improved the backtest and working-tree benchmark scripts, with more tests
* Tidied up code comments, now limited to 100 characters via ESLint

### Removed

* Removed a parser workaround for a long-fixed Firefox regex bug
* Removed commitlint, which only checked commit message lengths

## [8.10.7] - 2026-10-07

### Fixed

* Fixed the `ignoreCustomFragments` ReDoS check leaving subtraction and intersection in `v`-flag character classes unjudged (e.g., `[[ab]&&[bc]]*b*`) and reading a subtracted character as a range (e.g., `[a--b]*b*`), which flagged patterns that do not backtrack and missed ones that do

## [8.10.6] - 2026-10-06

### Fixed

* Fixed `minifyJS`, `minifyCSS`, and `processScripts` reading SVG `script` and `style` content as written outside `minifySVG`, which left it unminified where it held character references (e.g., `<svg><script>if (a &amp;&amp; b) c()</script></svg>`)
* Fixed `script` and `style` elements in SVG and MathML being read as raw text where HTML reads markup, which broke the output where a CDATA section held their end tag (e.g., `<svg><script><![CDATA[x("</script>")]]></script></svg>`), kept character references under `decodeEntities`, and minified MathML `script` and `style` content, which neither runs nor applies
* Fixed CDATA sections in SVG and MathML being read as comments, which `removeComments` removed with their text, `collapseWhitespace` removed whitespace next to, and the first `]>` ended; an unclosed one no longer fails the parse
* Fixed `mergeScripts` merging MathML `script` elements, whose text is shown
* Fixed `removeUnusedCSS` missing class names and IDs written with character references in SVG scripts
* Fixed HTML elements that end SVG and MathML content (e.g., `<svg><p>` or `<math><div>`) being read as foreign, which kept `script` and `style` elements after them from holding raw text: An unescaped `<` failed the parse, and `decodeEntities` and `minifyCSS` decoded character references (e.g., `<svg><b><script>if (a &amp;&amp; b) c()</script></b></svg>`)

### Changed

* An unescaped `<` that starts no tag in an SVG `script` or `style` element is now a parse error, as it is in HTML content; write it as `&lt;` or within a CDATA section, or use `continueOnParseError`
* Improved performance, with less work for attributes without a default value, for trailing whitespace next to start tags and text, and for start tags without `maxLineLength`

## [8.10.5] - 2026-10-05

### Fixed

* Fixed `minifySVG` leaving SVG unoptimized when it contains a bare `&` (e.g., `<text>A & B</text>`) or a character reference only HTML reads (e.g., `&copy` or `&NotEqualTilde;`)
* Fixed `minifySVG` turning references HTML reads as Windows-1252 characters into control characters (e.g., `&#128;` into `U+0080` rather than `€`)
* Fixed `minifyCSS` and `minifyJS` reading character references and CDATA sections in SVG as written under `minifySVG`, which removed `style` attributes and rules (e.g., `style="font-family: &quot;Fira Sans&quot;"`) and left scripts unminified

## [8.10.4] - 2026-10-04

### Changed

* Improved `decodeEntities` performance, with text and attribute values that contain entities decoded synchronously once the entity decoder has loaded
* Improved CLI performance on worker threads, with the largest files handed out first so that a large file found late no longer holds up the run

## [8.10.3] - 2026-10-03

### Fixed

* Fixed unquoted attribute values of about 20 KB or more being cut short, with the rest written out as an attribute of its own (e.g., a long `data:` URL in `<img src=…>`)

### Changed

* Improved attribute performance, with less work for attributes that collapse to their name as well as for `srcset` values

## [8.10.2] - 2026-10-02

### Fixed

* Fixed `collapseWhitespace` removing whitespace before inline elements not written in lowercase, also without `caseSensitive` (e.g., `a <SPAN>b</SPAN>` became `a<span>b</span>`), including custom elements from `inlineCustomElements` (e.g., `myElement`)
* Fixed `collapseWhitespace` keeping a single trailing line break in a `pre` element closed by `</PRE>` (e.g., in `<pre>\nfoo\n</PRE>`), which it removes before `</pre>`
* Fixed `collapseWhitespace` not removing whitespace next to hidden inputs whose `type` isn’t written in lowercase (e.g., `<input type=Hidden>`)
* Fixed `caseSensitive` treating HTML elements and attributes not written in lowercase as unknown ones, which kept most options from applying to them (e.g., `minifyJS` to `<SCRIPT>`, `removeOptionalTags` to `<LI>`, or `removeRedundantAttributes` to `DIR=ltr`) and made `collapseWhitespace` collapse whitespace in `<PRE>` and `<TEXTAREA>` and remove it around inline elements like `<SPAN>`; HTML names are now read in any case, as browsers do, while the output and hooks get them as written (with `removeEmptyElementsExcept` and `inlineCustomElements` matching any case)
* Fixed some boolean attributes without a value getting their name for a value (e.g., `<input disabled>` became `<input disabled=disabled>`, and `<input DISABLED>` `<input disabled=DISABLED>`), which `collapseBooleanAttributes` would only undo
* Fixed `canCollapseWhitespace` having no effect on its own, as trimming collapsed the whitespace between tags anyway; it now keeps the runs inside an element as written, which `canTrimWhitespace` may still trim at the edges
* Fixed `canTrimWhitespace` not keeping whitespace as written in an element it decides on by attributes, where a later end tag could still trim the element’s trailing whitespace (e.g., the space before the first `</div>` in `<div><div class=keep>a </div></div>`), or in text next to only one tag

### Changed

* Improved parser performance, with fewer allocations per tag and text node and the raw-text check only rerun when open elements change

## [8.10.1] - 2026-10-02

### Fixed

* Fixed `collapseWhitespace` keeping whitespace before elements that don’t render, like `script`, `meta`, or `link`, where nothing after them renders it (e.g., the space in `<img src="a"> <script></script></body>`), and after them, where nothing before them renders it (e.g., in `<p><script></script> text`), as well as on both sides of such an element, where one space is enough (`a <script></script> b` now becomes `a<script></script> b`)
* Fixed `collapseWhitespace` keeping whitespace between an element that doesn’t render and an `htmlmin:ignore` block that starts with one (e.g., between `meta` elements in `head`)

## [8.10.0] - 2026-10-01

### Fixed

* Fixed `removeEmptyElements` removing `label`, `output`, and `template` elements with a `for` attribute, like a `label` styled as a menu toggle, an `output` for scripts to fill, or a `template` that clears the content it targets
* Fixed `minifySVG` removing empty attributes, which may serve as CSS hooks (e.g., `[data-v-…]` selectors) or carry meaning (`alt=""` in `foreignObject`); SVGO’s `removeEmptyAttrs` plugin is now off for inline SVG
* Fixed `minifySVG` skipping SVGO for an SVG with an attribute without a value (e.g., Vue’s `data-v-…` markers), which isn’t valid XML; such attributes now get an empty value for SVGO, which `collapseEmptyAttributes` removes again afterwards
* Fixed `minifyURLs` treating `<script for>` as a URL
* Fixed `removeUnusedCSS` overlooking classes and IDs that follow another name in a selector (e.g., `p.note`, `ul#menu`, or the second class in `.a.b`), whose rules it never removed
* Fixed cache keys for large CSS, JavaScript, and SVG inputs, whose 32-bit hash could, if rarely, hand one input another’s minified result; they now use a 53-bit hash

### Added

* Added the removal of individual selectors to `removeUnusedCSS`: Selectors naming an unused class or ID now go from their list, and the rule stays for the rest (e.g., `.used, .unused {…}` becomes `.used {…}`), where previously the rule was kept whole unless all its selectors were unused
* Added the removal of selectors for elements a document doesn’t contain to `removeUnusedCSS` (e.g., `dialog {…}` on a page without `dialog`); elements the parser supplies (like `html`, `body`, or `tbody`) and element names in inline scripts count as used, and `safelist` keeps those only external scripts create
* Added `<audio src>`, `<button formaction>`, `<embed src>`, `<frame longdesc>`, `<frame src>`, `<iframe src>`, `<input formaction>`, `<source src>`, `<track src>`, `<video poster>`, and `<video src>` to the attributes `minifyURLs` processes
* Added support for [processing instructions](https://html.spec.whatwg.org/multipage/syntax.html#processing-instructions) (e.g., `<?start name="feed">`, `<?end>`, and `<?marker name="feed">` for `<template for>`), which the parser now reads without a parse error and HMN keeps as written: `removeComments` leaves them alone, `removeEmptyElements` keeps elements holding them, and `collapseWhitespace` keeps whitespace between them and text; with `continueOnParseError`, what starts like one but isn’t (e.g., `<?xml …>` or `<? …>`) is now read as a bogus comment, as in browsers, and kept as written unless `removeComments` removes it

### Changed

* Changed the default `ignoreCustomFragments` pattern for `<? … ?>` to `/<\?(?:php[\t\n\r ]|=|\$|xml(?:-stylesheet)?(?![\w-])|\s)[\s\S]*?\?>/i`, which covers PHP (including short tags) and XML declarations but not processing instructions: The previous pattern reached from a processing instruction to the next `?>`, and could break markup in between (e.g., dropping `</div>` from `<?start name="a"><div><?php echo 1 ?></div>`)
* Implemented removal of repeated class names from `class` attributes (e.g., `class="a b a"` becomes `class="a b"`)

## [8.9.0] - 2026-10-01

### Fixed

* Fixed `continueOnParseError` keeping an end tag without a name as text, which made it show; like browsers, HMN now drops `</>`, and reads `</` followed by anything but a letter (e.g., `</ x>` or `</3>`) as a comment up to the next `>`

### Added

* Added reporting of the parse errors `continueOnParseError` handles: Each now reaches `log` (and the CLI’s `--verbose` and `--dry` output) with its line and column and how it was handled (e.g., `Warning: Parse error at line 1487, column 21: Dropped end tag without a name`)

## [8.8.1] - 2026-09-30

### Changed

* Improved performance, as the parser now only awaits a start tag when an attribute value needed asynchronous work

## [8.8.0] - 2026-09-30

### Fixed

* Fixed `collapseInlineTagWhitespace` removing whitespace next to text and between text-level elements, which ran words together (e.g., `The <code>this</code> Keyword` became `The<code>this</code>Keyword`, and `<code>a</code> <code>b</code>` became `<code>a</code><code>b</code>`); the option now only removes whitespace between tags, and keeps it around `a`, `code`, `dfn`, `cite`, `q`, `label`, `math`, and other text-level elements
* Fixed `collapseWhitespace` removing whitespace around `data` elements (e.g., `Price <data value="1">10</data> EUR` became `Price<data value="1">10</data>EUR`), and likewise around `audio`, `canvas`, `embed`, `iframe`, `map`, `picture`, `slot`, and `video`
* Fixed `collapseWhitespace` removing whitespace next to text around elements that don’t render, which ran the text on either side together (e.g., `a <script></script> b` became `a<script></script>b`); this applies to `area`, `datalist`, `link`, `meta`, `noscript`, `script`, `style`, and `template`
* Fixed `collapseWhitespace` removing whitespace between two elements that don’t render, which ran the text on either side together (e.g., `a<script></script> <script></script>b` became `a<script></script><script></script>b`)
* Fixed `mergeScripts` dropping whitespace between the scripts it merges, which ran the text on either side together (e.g., `a<script>x()</script> <script>y()</script>b` became `a<script>x();y()</script>b`); the whitespace now follows the merged script
* Fixed the parser closing an open `p` at start tags that don’t close it in browsers, like `meta`, `style`, `title`, `option`, or `source`; only the start tags the HTML parsing algorithm names close it now, so that, for example, microdata in paragraphs no longer loses the whitespace around it
* Fixed the parser leaving a `p` open when a block or another `p` starts inside an element within it (e.g., the `div` in `<p><span>a<div>b</div></span></p>`, or the second `p` in `<p><span>a<p>b</p></span></p>`), which browsers close the `p` at
* Fixed `removeOptionalTags` omitting a stray `</p>`, which browsers read as an empty `p` (e.g., the last `</p>` in `<p>a<div>b</div></p>` or `<p>a<p>b</p></p>`), as well as the end tag before it
* Fixed `removeOptionalTags` omitting `</p>` before end tags that don’t close it in browsers, like `</span>`, `</label>`, `</foreignObject>`, or `</title>` in SVG, which pulled the rest of the page into the `p`: `</p>` is now only omitted before end tags like `</div>`, `</li>`, or `</td>`
* Fixed the parser closing an open `p` at `table`, and `removeOptionalTags` omitting `</p>` before it, under doctypes that trigger quirks mode (like HTML 3.2), where `table` doesn’t close a `p`; which doctypes do follows the HTML parser (so that, for example, XHTML 1.0 Strict, HTML 4.01 Strict, and `<!doctype html system "about:legacy-compat">` don’t), markup whose doctype `useShortDoctype` replaces is read as no-quirks, and without a doctype that counts (the first one, after nothing but comments and whitespace), what either mode needs stays
* Fixed a doctype without a name (`<!DOCTYPE>`) causing a parse error; it now sets quirks mode, as in browsers
* Fixed end tags of formatting elements like `a`, `em`, or `strong` being dropped where the parser found them stray, although browsers still act on them, and `removeEmptyElements` removing such an element where a block closed it, although browsers reopen it after the block

### Added

* Added `collapseEmptyAttributes` option to omit empty attribute values (e.g., `alt=""` becomes `alt`), which the HTML parser reads the same way; the option is part of the “comprehensive” preset

### Changed

* Changed `removeEmptyElements` also to remove elements left empty by the removal (e.g., `<span class="field"><span class="content"></span></span>` now goes entirely)
* Changed `removeEmptyElements` to keep elements with a `role`, `tabindex`, or ARIA attribute, unless the value is empty, as well as custom elements and `canvas`, as such elements serve a purpose while empty (e.g., `<span role="img" aria-label="Logo"></span>`, `<div aria-live="polite"></div>`, or `<my-player></my-player>`)
* Updated measured effects in the README’s “Optimizing for compression” section

## [8.7.0] - 2026-09-28

### Fixed

* Fixed removed comments and tags leaving lines with nothing but whitespace behind when whitespace isn’t collapsed: Such lines are now removed, too, while blank lines from the source and whitespace in `pre`, `textarea`, and similar elements stay
* Fixed `removeOptionalTags` dropping whitespace in `pre` along with an end tag omitted at its end, under `collapseWhitespace`

### Changed

* Changed output no longer to start or end in whitespace: Whitespace at the start and end of the output is now removed, regardless of options, unless kept verbatim (e.g., in `pre` left open at the end), next to custom fragments, in partial markup (`partialMarkup`), or under `conservativeCollapse` or `preserveLineBreaks`

## [8.6.0] - 2026-09-27

### Added

* Added `collapseNoBreakSpaces` option that works with `collapseWhitespace` to enable removing whitespace next to no-break spaces, narrow no-break spaces, and figure spaces in text, whether written as characters or character references (e.g., `a &nbsp; b` becomes `a&nbsp;b`, `5 &#8239;km` becomes `5&#8239;km`); runs of no-break spaces are kept

## [8.5.3] - 2026-09-21

### Changed

* Improved whitespace-collapse performance (~5% faster overall on reference corpus, the whitespace pass itself ~25% faster)

## [8.5.2] - 2026-09-18

### Fixed

* Fixed `maxLineLength` changing how pages render and producing output that changed again when minified once more: Lines now split only in tags, between attributes or before a tag’s `>`, and no longer in text, `pre`, `textarea`, `script`, or `style` content, or between tags (e.g., before, `<p>Welcome <b>xyzxyz</b>.</p>` became `<p>\nWelcome \n<b>xyzxyz\n</b>.</p>`, and `<div data-attr="foo"></div>` became `<div data-attr="foo">\n</div>`, which no longer matched `:empty`)
* Fixed `maxLineLength` doubling the space before custom fragments in tags (e.g., `<p <?= $attrs ?>>` became `<p  <?= $attrs ?>>`)

### Changed

* Changed `noNewlinesBeforeTagClose` to keep end tags whole, now that lines no longer split before them

## [8.5.1] - 2026-09-18

### Fixed

* Fixed `trimCustomFragments` breaking markup and changing content: It now removes whitespace next to custom fragments only where it would remove whitespace in plain markup, too, and keeps it in tags, attribute values, CSS, and JavaScript (e.g., before, `<div <?= $attrs ?>>` became `<div<?= $attrs ?>>`, `Hello <?= $name ?> !` became `Hello<?= $name ?>!`, `return <?= $x ?>` became `return<?= $x ?>`)
* Fixed custom fragments running into tag and attribute names being separated from them (e.g., `data-<?= $key ?>="1"` became `data- <?= $key ?>="1"`), and dropped from end tags

## [8.5.0] - 2026-09-17

### Added

* Added API-only `canMinifyCSS`, `canMinifyJS`, and `canMinifySVG` hooks to exempt individual pieces of CSS, JavaScript, and SVG from the built-in minifiers

## 2026-09-15

### Fixed

* Fixed working-tree benchmark not passing each page’s URL to `minifyURLs` when that option came from a `preset` in the options file

### Added

* Added “Optimizing for compression” and “Removing empty elements” sections to the README, with measured effects of `sortAttributes`, attribute quotes, and `removeEmptyElements` on Gzip and Brotli output
* Added Gzip and Brotli sizes to the backtest and the working-tree benchmark, as well as a `--preset` option to the benchmark
* Added tests for backtest and benchmark scripts

### Changed

* Corrected the README on `sortAttributes`, which improves compression on average but not for every page

## [8.4.5] - 2026-09-14

### Fixed

* Fixed `minifySVG` breaking inline SVG by running SVGO plugins that treat each SVG as a standalone file; these plugins are now off unless the SVGO options set `plugins`
* Fixed `minifySVG` removing SVG elements and attributes written in a case other than SVG’s own (e.g., `viewbox`); wherever SVGO reads, names are now written the way HTML reads them
* Fixed the end tag of an `svg` or `math` element not written in lowercase coming out in lowercase (e.g., `<SVG>…</svg>`), which also kept SVGO from optimizing such an SVG

## [8.4.4] - 2026-09-14

### Fixed

* Fixed JavaScript config files losing values JSON cannot express—functions for `minifyCSS`, `minifyJS`, and `minifyURLs`, as well as in `minifySVG` plugins, were silently dropped, regular expressions for regex options made the run fail, and regular expressions in `removeUnusedCSS.safelist` were ignored
* Fixed caches returning a result minified with different engine options when the options differed only in functions or regular expressions (e.g., a Lightning CSS visitor, Terser’s `format.comments`, or an SVGO plugin)

## [8.4.3] - 2026-09-14

### Changed

* Made the CLI write output by way of a temporary file, so that an exit leaving no chance to clean up cannot leave a half-written file
* Ensured a minifier engine that cannot be loaded throws a configuration error rather than something `continueOnMinifyError` waves through with only a log entry

### Fixed

* Fixed the error for an engine package that is installed but fails to load, which pointed at the install command rather than naming the failure
* Fixed a non-string `minifyJS` `engine` failing with a type error rather than the unsupported-engine message

## [8.4.2] - 2026-09-09

### Changed

* Improved whitespace-collapse performance (~10% faster overall on reference corpus)

## [8.4.1] - 2026-09-08

### Changed

* Updated the CLI to use worker threads automatically for a smaller batch that still carries enough input to share out across files
* Updated verbose output to name how many worker threads a run uses

## [8.4.0] - 2026-09-04

### Added

* Added `--workers` flag to the CLI, spreading a multi-file run (`--input-dir`) across worker threads rather than minifying one file after another; runs of 128 files or more use workers without the flag

### Changed

* Improved `minifyJS` performance with the SWC engine: Inline script bodies are now minified as one batch ahead of the parse, rather than one at a time as the parse reaches them
* Made minifier warnings under `--verbose` and `--dry` name the file they came from when a run covers a directory (where several files are minified at once and their lines interleave)
* Made `cacheCSS`, `cacheJS`, and `cacheSVG` accept `0` to switch a cache off (where they used to clamp it to `1`); negative values now fall back to the default size (they already did for `HMN_CACHE_*` environment variables)
* Improved the working-tree benchmark with a `--cold` mode, which switches the caches off so that external-minifier work that warm caches would hide is redone

## [8.3.1] - 2026-08-30

### Changed

* Improved parser hot-path performance, with hand-rolled scans replacing regexes for the common ASCII tag names and end-tag matches

## 2026-08-28

### Added

* Added a “Show invisibles” view to the web demo, marking no-break spaces, soft hyphens, and zero-width and control characters that the output otherwise shows as nothing (or as no more than a gap)
* Added a “Copy” button to the web demo, to allow to copy minified code

### Changed

* Split the web demo’s URL state handling out into demo/lib/url-state.js, which puts the option migrations and the state it encodes under test without a page to run in

## [8.3.0] - 2026-08-27

### Added

* Added warnings for options that rely on another option, which used to pass silently

### Changed

* Documented which options rely on another option to take effect

## [8.2.2] - 2026-08-26

### Changed

* Improved parsing and whitespace-collapse performance (~6% faster overall on reference corpus)

## [8.2.1] - 2026-08-26

### Fixed

* Improved handling of `plaintext`, whose content is text to the end of the document

## [8.2.0] - 2026-08-26

### Fixed

* Improved handling of slashes on start tags:
  - Fixed a trailing slash closing the element, which HTML ignores outside SVG and MathML—`<div/>x</div>y` was read as `<div>xy`, moving content that stood outside the element into it and dropping the end tag that really closed it
  - Fixed a self-closed `<svg/>` or `<math/>` leaving the rest of the document to be read as SVG or MathML, which kept element names in the case they were written in, kept slashes on HTML elements, and left `minifySVG` holding a block that no end tag ever closed
  - Fixed a self-closed `<foreignObject/>` or `<annotation-xml/>` losing its slash to the HTML context it opens for its content, where the element itself is SVG or MathML
  - Fixed the text after a self-closed `<script/>` or `<style/>` being minified as if the element held it
  - Fixed `keepClosingSlash` stopping at the HTML a `foreignObject` or `annotation-xml` holds, where the slash closed the element as the option asks but was then dropped, which moved the content behind it into that element
* Improved what `minifySVG` hands to SVGO:
  - Fixed an element that closes itself in HTML alone—a `<br>` or an `<img>`—reaching SVGO unclosed, which made SVGO reject the block and leave the whole graphic unoptimized; such elements are written self-closing wherever SVGO reads them
  - Fixed an attribute value that the source left unquoted—valid HTML, invalid XML—reaching SVGO that way
  - Fixed `removeOptionalTags` omitting end tags in that same block, which is as invalid there—the option now stops at an SVG handed to SVGO, and applies as before everywhere else, MathML included
  - Fixed `collapseBooleanAttributes` writing valueless attributes into the block, which is held back the same way
  - Fixed an end tag that HTML lets the source leave out—the first `</p>` in `<p>a<p>b`, and likewise for `<li>`, `<td>`, and the rest—reaching SVGO missing, which cost the graphic its optimization; such end tags are written back wherever SVGO reads them

### Changed

* Updated `keepClosingSlash` to say how the input is read as well as how it is written—the slash is kept, as before, and closes the element it sits on

## [8.1.2] - 2026-08-25

### Fixed

* Fixed the content of `title` and `textarea` being read as markup
* Fixed the content of `iframe` and `xmp` being read as markup, and `decodeEntities` resolving character references in it, which raw text keeps
* Fixed `collapseWhitespace` collapsing whitespace in `xmp`, `listing`, and `plaintext`, which render preformatted, as `pre` does
* Fixed an end tag whose name merely starts with that of the element being parsed (as `</scriptx>` does for `<script>`), ending it and dropping everything up to the tag that really ends it
* Fixed the content of an unclosed `script` or `style` element being dropped—an element whose content is text (`script`, `style`, `textarea`, `title`) now holds the rest of the input
* Fixed `decodeEntities` escaping every `<` in `textarea` and `title`, where only the element’s own end tag needs it
* Fixed the scan for an element’s own end tag rescanning the rest of the input at every near match (where a fragment such as `</script ` repeated cost minutes rather than milliseconds)
* Fixed an end tag ending at the first `>`, even where that bracket stood inside one of its attribute values (as in `</textarea foo="x>y">`), which left the rest of the tag in the document as text
* Fixed the scan for the end of a comment, and of a downlevel-revealed conditional comment, rescanning the rest of the input at every opener that has no end (where `continueOnParseError` and a fragment such as `<!--` repeated cost minutes rather than milliseconds)
* Fixed `pre`, `table`, `main`, `nav`, `section`, `search`, `menu`, `listing`, `xmp`, `plaintext`, `center`, and `dir` not ending an open paragraph the way the spec has them, which left the paragraph open across the element and put the end tag `includeAutoGeneratedTags` writes behind it
* Fixed whitespace standing behind `textarea` being read as part of what the element keeps verbatim, which kept `collapseWhitespace` off it until a second run
* Fixed `decodeEntities` reading `textarea`, `title`, `iframe`, and `xmp` as elements whose content is text by name alone, where the namespace decides it—in SVG and MathML they hold markup, and escaping only their own end tag turned the text `&lt;b&gt;` into a live `<b>` element
* Fixed any `encoding` attribute on `annotation-xml` deciding whether the element holds HTML, where the first one alone does

## [8.1.1] - 2026-08-24

### Fixed

* Fixed `removeOptionalTags` having no effect wherever whitespace sat between tags, which made the option look like it only worked together with `collapseWhitespace`
* Fixed an optional end tag being omitted twice, once where it was written and once wherever the next end tag stood, which could drop markup that was never optional
* Fixed a `<tr>`, `<td>`, or `<th>` start tag not closing the row or cell it follows, which put the end tags `includeAutoGeneratedTags` writes for `<table><tr><td>a<tr><td>b</table>` at the end of the table rather than at the end of each row
* Fixed whitespace at the end of an element surviving `collapseWhitespace` where more than one comment trailed behind it, which a second minification run then removed
* Fixed `preserveLineBreaks` losing the line break it keeps wherever `removeOptionalTags` omitted a tag next to it, and losing it to a space where `conservativeCollapse` was on as well
* Fixed whitespace next to a tag `removeOptionalTags` omitted being trimmed inside `pre` and `textarea`, and wherever `canTrimWhitespace` asked for it to stay, where it is kept verbatim rather than collapsed
* Fixed no-break spaces separating two consecutive `htmlmin:ignore` blocks being dropped, or collapsed into a single one, under `collapseWhitespace`

## [8.1.0] - 2026-08-19

### Fixed

* Fixed the `ignoreCustomFragments` risk analysis missing two unbounded repeats that overlap without being spelled alike—`[a]*a*` and `\w*\d*` split a run of input the same way `a*a*` does, and are now flagged the same way
* Fixed the `ignoreCustomFragments` risk analysis reading patterns without their flags, so that `/.*\n*/s` and `/[a]*A*/i` passed as the flagless sources they are spelled as
* Fixed the `ignoreCustomFragments` risk analysis reading `\b` inside a character class as a word boundary rather than the backspace it stands for
* Fixed regex sources being read as though a character class could not nest, so that a `v` pattern like `/[[a][b]]*b*/v` was analyzed—and, under `i`, rewritten—from the wrong class boundary
* Fixed the demo building regex options with `new RegExp` rather than the `/…/flags` parsing the library itself uses, so that a pattern entered as `/ng-class/`—the form the demo’s `customAttrCollapse` example shows—matched literal slashes, and no pattern could carry flags

### Changed

* Updated `customAttrAssign` and `customAttrSurround` patterns carrying `u`, `v`, or `m` to refuse with an error, where the flag changes what the source matches (a flag the source does not depend on, as in `/x=/u`, is left alone)
* Updated `ignoreCustomFragments` patterns whose unbounded repeats reach each other across atoms that can match empty—`a*b*a*`, `\s*\w*\s*`—to be flagged as backtracking risks, which `strictCustomFragments` rejects outright
* Updated the same analysis to read a group by what its body can match
* Updated the same analysis to compare repeats across a group boundary, flagging `(a*)a*` like `a*a*`
* Split the demo’s option building out into demo/get-options.js, which puts the regex options it assembles under test without a page to run in

## [8.0.0] - 2026-08-19

### Fixed

* Fixed `ignoreCustomFragments` patterns losing their flags (`/…/i` matched case-sensitively and `/…/s` left `.` stopping at line terminators)
* Fixed the `ignoreCustomFragments` ReDoS warning firing for every `*` or `+`, which flagged linear patterns—among them HMN’s defaults, whenever they were passed explicitly
* Fixed custom fragment matching costing O(n²) on documents that open fragments they never close—`ignoreCustomFragments` patterns that wrap an any-character or negated-class body in literal delimiters are matched by scanning for those delimiters in linear time
* Fixed a whitespace run longer than 200 characters next to a custom fragment being split at that bound, which discarded the excess—or, under `collapseWhitespace`, left two spaces where one belonged
* Fixed `customAttrAssign` and `customAttrSurround` patterns losing their flags, so that a `/…/i` pattern matched case-sensitively
* Fixed an entity-encoded `iframe srcdoc` not being minified
* Fixed a malformed `iframe srcdoc` document aborting the whole run despite `continueOnMinifyError`
* Fixed `removeUnusedCSS` minifying `iframe srcdoc` style sheets against the parent document’s symbols—the nested document now gets its own set
* Fixed CLI error messages reading `undefined` when the thrown value was not an `Error`

### Added

* Added `strictCustomFragments` to reject `ignoreCustomFragments` patterns that risk catastrophic backtracking, rather than warning about them—those are the patterns that reach the backtracking path, so an error is the safer answer where the patterns or the input are not fully under your control
  - The risk analysis is capped: Patterns longer than 10,000 characters or nested deeper than 50 groups are judged risky rather than analyzed further

### Changed

* **BREAKING:** Removed `customFragmentQuantifierLimit` in favor of linear matching, `strictCustomFragments`, and `maxInputLength`
  - **Migration:** Drop the option
* Sped up `sortAttributes` and `sortClassNames` on documents with many distinct attribute names or classes
* Sped up URL minification in style sheets with many `url()` references (by consuming replacement results by index instead of quadratic array shifting)
* Moved the web demo onto the same ReDoS pattern check as the minifier, which had drifted from its own copy
* Extended ESLint to the backtest scripts and resolved reports
* Extended type checking beyond src/ to cli.js, scripts/, and build configuration

## [7.6.0] - 2026-08-18

### Added

* Added `removeUnusedCSS` option to enable removing rules from `style` elements whose class or ID selectors the document doesn’t reference (requires `minifyCSS`, since removal runs through Lightning CSS)
* Added minifier diagnostics to `--verbose` (and `--dry`, which implies it)
* Added reporting for invalid CSS under `errorRecovery`—with `continueOnMinifyError` enabled (the default), Lightning CSS reports invalid rules instead of throwing, which is done through the `log` hook

### Changed

* Updated `minifyCSS`, `minifyJS`, and `minifySVG` to refuse a string value and report it instead of reading any non-empty string as “on”—pass `true` or an options object instead; config file and CLI values are unaffected where they parse as JSON, so `"true"` and `"false"` keep working

## [7.5.3] - 2026-08-13

### Changed

* Forced update with the latest dependencies

## [7.5.2] - 2026-07-27

### Fixed

* Fixed JSON script minification decoding `<` escapes, which let a `</script>` inside a payload end the script element—`<` is now escaped as `\u003C` in the output

## [7.5.1] - 2026-07-26

### Added

* Added a top-level `types` field mirroring the `exports` types condition, so that the bundled type definitions are recognized by npmjs.com and by projects still on TypeScript’s legacy `node` module resolution

## [7.5.0] - 2026-07-19

### Fixed

* Fixed a regular expression denial-of-service (ReDoS) in the parser: A long unterminated end tag (e.g., `</aaaa…` with no closing `>`) could have caused quadratic (O(n²)) backtracking in the end-tag pattern on the default `minify()` path; the parser now skips that pattern when no `>` lies ahead, restoring linear-time parsing

### Changed

* Improved performance by moving special-case handling off the minifier’s hot paths:
  - Processed options are now memoized per options object, sparing batch runs the repeated regex parsing, closure creation, and option-signature stringification on every `minify()` call; pathological options objects (e.g., cyclic ones) safely skip memoization, with a one-time warning
  - The `minifyURLs` cache now persists across `minify()` calls (per `site` configuration), matching the process-lifetime behavior of the CSS/JS/SVG caches
  - The parser lowercases each tag name once instead of once per element-set lookup, and the whitespace/comment handlers no longer allocate closures per text node
  - SVG/MathML foreign-content handling is skipped entirely for documents without `<svg>`/`<math>` elements
  - `mergeScripts` merges consecutive scripts in a single pass instead of rescanning the document after every merge, and `maxLineLength` output assembly is no longer quadratic in the number of segments
* Updated security-relevant warning about unlimited quantifiers in `ignoreCustomFragments` to reach console once per process, even without a `log` hook, and only firing for explicitly passed fragments

## [7.4.0] - 2026-07-18

### Added

* Added automatic config file discovery: If an html-minifier-next.config.json file (or, for compatibility, htmlminifier.config.json) is present in the working directory, it’s loaded without needing `--config-file`—an explicit `--config-file` still takes precedence, a note on STDERR reports which file was picked up, and the standalone `--zero` mode remains config-free

### Changed

* Raised the declared Node.js minimum from ≥22 to ≥22.13, reflecting the effective floor of current dependencies

## [7.3.0] - 2026-07-17

### Added

* Added cache hit/miss statistics for the CSS, JavaScript, and SVG minification caches: the `getCacheStats()` function exposes per-cache `gets`, `hits`, `size`, and `limit`; the CLI’s `--verbose` and `--dry` modes print a one-line-per-cache summary to STDERR at the end of a run, omitting caches that were never touched (e.g., when the corresponding minifier is disabled)
* Added a fixed 1 MB entry size cap to the caches—oversized blocks are still minified normally but are no longer stored, bounding worst-case cache memory without affecting realistically sized inline content

## [7.2.0] - 2026-07-09

### Fixed

* Fixed the `--cache-css`, `--cache-js`, and `--cache-svg` CLI flags as well as the corresponding `cacheCSS`, `cacheJS`, and `cacheSVG` config file options being accepted but not applied—cache sizes are now forwarded to the minifier, and config files no longer warn about the cache options as unknown

### Added

* Added a JSON Schema for configuration files (html-minifier-next.schema.json, shipped with the package)—referencing it via `$schema` enables editor validation, autocomplete, and inline documentation; the schema is generated from the shared option definitions (`npm run build:schema`, part of `npm run build`) and kept in sync by tests

## [7.1.0] - 2026-07-08

### Fixed

* Fixed `srcset` handling corrupting URLs that contain commas (e.g., Cloudflare Images URLs like `/cdn-cgi/image/fit=contain,width=320/…`)—image candidates are now split per the HTML spec’s `srcset` parsing algorithm instead of naively on every comma

### Added

* Added support for the `imagesrcset` attribute on `link` elements (as used for `rel="preload" as="image"`)—it now receives the same minification as `srcset` on `img` and `source` elements, including descriptor normalization and `minifyURLs` support

## [7.0.0] - 2026-06-15

### Fixed

* Fixed `caseSensitive` being ignored for HTML content inside SVG `foreignObject` and MathML `annotation-xml`—the name normalization function of the surrounding HTML context is now preserved across the namespace transition

### Added

* Added warnings for unknown or deprecated options (both in the API and for CLI config files), catching typos as well as options removed or renamed in earlier versions; in the API, these warnings (like the “unknown preset” warning) are routed through a user-provided `log` hook, falling back to `console.warn`
* Added the `preset` option to the public `MinifierOptions` TypeScript type (the option was documented and supported, but missing from the type)
* Declared the supported Node.js versions (≥22) via the package.json `engines` field
* Documented the API-only options `canCollapseWhitespace`, `canTrimWhitespace`, and `log` in the README (previously only covered by TypeScript types)

### Changed

* **BREAKING:** Dropped CommonJS support—HMN is now ESM-only
  - **Migration:** Consumers using `require('html-minifier-next')` must migrate to `import`; the `"main"` field and dist/htmlminifier.cjs are no longer shipped
* **BREAKING:** Merged `removeScriptTypeAttributes` and `removeStyleLinkTypeAttributes` into a single `removeDefaultTypeAttributes` option
  - **Migration:** Replace either or both old options with `removeDefaultTypeAttributes: true`
* **BREAKING:** Removed an undocumented `name` option—it was the internal mechanism behind `caseSensitive`, and user-supplied values are now ignored (with a warning)
* Split the TypeScript options typing into the public `MinifierOptions` input type and an internal `ProcessedOptions` type—internal properties no longer appear in the public options type

## [6.2.11] - 2026-06-09

### Added

* Added a warning when a file with a non-HTML extension (`.css`, `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.tsx`, `.svg`) is passed as input—HMN processes CSS, JavaScript, and SVG only when embedded in HTML, so standalone non-HTML files may produce incomplete or broken output

## [6.2.10] - 2026-06-07

### Added

* Added `-i`/`--input <file>` flag as an explicit alternative to passing the input file as a positional argument, creating a symmetrical pair with `-o`/`--output` (and mirroring the `-I`/`-O` convention for directories)

### Changed

* Improved the error message when `-I`/`--input-dir` is given a file path instead of a directory—it now includes a suggestion to use `-i`/`-o` instead

## [6.2.9] - 2026-06-06

### Fixed

* Fixed `isIgnoredComment` silently skipping when `ignoreCustomComments` was a non-array value (falsy length); now guarded explicitly
* Fixed several latent type issues uncovered by stricter checking

### Changed

* Extended TypeScript strictness
* Enabled `checkJs: true` and `strict: true` in tsconfig.json, making TypeScript type-check all JavaScript source files with strict settings

## [6.2.8] - 2026-06-02

### Changed

* Improved minification performance by skipping the `ignoreCustomFragments` scan when the input contains no matching fragments
  - The fragment-extraction regex is padded with bounded whitespace quantifiers on both sides, which made the engine consume and backtrack at every whitespace run across the whole document—wasted work for the common case of no template fragments
  - A cheap unpadded probe now precedes the full replace; since the padding is optional and at least one fragment match is required, a probe that finds nothing guarantees the replace is a no-op

## [6.2.7] - 2026-05-22

### Fixed

* Fixed optional tags (e.g., `</head>`, `<body>`) not being removed when immediately followed by an `htmlmin:ignore` block or an `ignoreCustomFragments` token
  - In the `htmlmin:ignore` case the UID placeholder comment was resetting the optional-tag state before the next element could trigger removal
  - In the `ignoreCustomFragments` case the synthetic tab padding on the replacement token was falsely registering as leading whitespace and suppressing removal

## [6.2.6] - 2026-05-14

### Added

* Added `hmn` as a short CLI alias for `html-minifier-next`

## [6.2.5] - 2026-05-14

### Changed

* Removed `continueOnParseError` from the `comprehensive` preset, because not related to minification aggressiveness (if needed, the behavior can be opted in explicitly)

## [6.2.4] - 2026-05-05

### Fixed

* Fixed three cases where `htmlmin:ignore` blocks caused a spurious space in the minified output when `collapseWhitespace` is enabled:
  1. An ignore block containing an HTML comment (e.g., `<!-- note -->`) followed by a block-level element in another ignore block (e.g., `<head>`) produced `<!-- note --> <head>` instead of `<!-- note --><head>`
  2. A closing block tag (e.g., `</p>`) hidden inside an ignore block followed by an inline element (e.g., `<a>`) produced `</p> <a>` instead of `</p><a>`, because the parser never saw the closing tag and kept the block open, treating the next inline element as inline content
  3. A closing block tag in one ignore block followed by an opening block tag in the next ignore block (e.g., `</section> … <section>`) produced `</section> <section>` instead of `</section><section>`

## [6.2.3] - 2026-05-02

### Fixed

* Fixed `minifyJS` silently skipping (or erroring on) event handler attributes whose values contain HTML entity references (e.g., `onclick="window[&quot;alert&quot;]()"`)—browsers decode attribute values before executing event-handler JS, so the minifier now decodes entities first and sees valid JavaScript

## [6.2.2] - 2026-05-02

### Fixed

* Fixed a cache key collision for large CSS, JS, and SVG inputs (>2,048 characters):
  - The previous fingerprint scheme (length + first/last 50 characters) could return incorrect cached minification results when two inputs shared the same length and the same first and last 50 characters
  - Keys for large inputs now use an FNV-1a hash of the full content

## [6.2.1] - 2026-05-01

### Fixed

* Fixed `collapseAttributeWhitespace` incorrectly collapsing whitespace in attributes where it is semantically significant:
  - `pattern` (regex literal spaces, e.g., `\d  \d` matching exactly two spaces)
  - `value` on form-submission elements (`input`, `option`, `button`, `data`, `param`) where the value is used verbatim—but not on numeric elements (like `li` or `meter`) where the browser normalizes it
  - `title` (line breaks and spacing render visibly in browser tooltips)
  - `placeholder` (spaces render visibly in inputs)
  - event handler attributes (spaces inside string literals, e.g., `onclick="alert('→     ←')"`)

## [6.2.0] - 2026-04-24

### Added

* Implemented boolean CLI options to support both `--option-name` (enable) and `--no-option-name` (disable), making it possible to override any option set by a preset or config file from the command line—e.g., `--preset=comprehensive --no-collapse-whitespace` (exception: `noNewlinesBeforeTagClose` already exposes only `--no-newlines-before-tag-close`, so no additional `--no-no-…` form is registered)
* Added the positive CLI form `--continue-on-minify-error` (the `continueOnMinifyError` option defaults to `true`; the flag is useful for overriding a config or preset that disables it)

### Fixed

* Fixed `--no-newlines-before-tag-close` being silently ignored due to a Commander.js key mismatch: the flag is now correctly applied

## [6.1.5] - 2026-04-24

### Fixed

* Fixed `continueOnParseError` failing to parse elements whose quoted attribute values (e.g., large base64 data URLs in `src`) exceed the internal 20 KB search window—previously the parser silently dropped the value, broke on the following `=`, and fell back to treating `<img` as text, which `decodeEntities` then encoded as `&lt;img`

## [6.1.4] - 2026-04-24

### Fixed

* Extended `continueOnParseError` error recovery to also include `<` in unquoted attribute values (e.g., `href=foo<bar`), consistent with HTML error-recovery rules and matching the treatment of `=` and `` ` `` added in 6.1.3

## [6.1.3] - 2026-04-23

### Fixed

* Fixed `continueOnParseError` incorrectly handling unquoted attribute values that contain `=` (e.g., `href=?b=c`)—the parser now includes `=` (as well as `` ` ``) in the value per HTML error-recovery rules, preserving tag structure and the closing tag instead of dropping it

## [6.1.2] - 2026-04-10

### Fixed

* Fixed `mergeScripts` to use a scanner instead of a regex for locating `</script>` boundaries, correctly handling scripts that contain a literal `</script>` string in their content
* Fixed CLI config file error messages to show only the relevant error for the detected file type (`.json`, `.cjs`, `.mjs`, `.js`), rather than reporting all three attempted parse errors at once
* Fixed LRU cache size validation for user-provided `cacheCSS`/`cacheJS`/`cacheSVG` option values: Non-finite values (`NaN`, `Infinity`) now fall back to the default size (`500`), non-integer values are floored, and values below `1` are clamped to `1` (previously only exactly `0` was coerced to `1`)

## [6.1.1] - 2026-04-07

### Fixed

* Fixed `mergeScripts` to no longer merge `<script type=module>` elements (each module has its own lexical scope, so merging can produce syntax errors) or other non-JS script types like `application/json` (whose content is not concatenable)

## [6.1.0] - 2026-04-07

### Changed

* Updated `<script type=module>` to automatically enable Terser’s and SWC’s `module: true` option, unlocking ES module–specific optimizations (e.g., unused variable elimination) that are only safe in module scope; classic scripts are unaffected

## [6.0.0] - 2026-04-05

### Changed

* **BREAKING:** Removed `processConditionalComments` option
  - Conditional Comments (`<!--[if IE]>…<![endif]-->`) were a proprietary Internet Explorer feature unsupported since IE 10 (2012) with no effect in any current browser
  - **Migration:** Conditional Comments are now treated as regular comments, that is, removed when `removeComments` is enabled, preserved as-is otherwise

## [5.2.2] - 2026-03-22

### Fixed

* Fixed `removeAttributeQuotes` being incorrectly suppressed inside MathML—MathML is never processed by SVGO, so the XML validity constraint that applies to SVG does not apply here

### Changed

* Changed `removeAttributeQuotes` being suppressed inside inline SVG when `minifySVG` is disabled—attribute quotes are now removed from SVG elements in that case, matching the behavior in regular HTML context (since inline SVG is parsed by the HTML parser, not an XML parser)

## [5.2.1] - 2026-03-17

### Changed

* Removed redundant ESLint rules from config that were already covered by `eslint:recommended`

## [5.2.0] - 2026-03-08

### Added

* Added `--zero` (`-z`) flag for zero-configuration in-place minification of all HTML files in the current folder and its subfolders, using comprehensive settings; emits a note and is ignored when combined with other options

### Changed

* Allowed `--input-dir` and `--output-dir` to point to the same directory

## [5.1.7] - 2026-03-06

### Changed

* Changed default CLI file extensions:
  - Removed `xhtml` (HMN’s HTML-oriented defaults are not designed and not safe for XHTML without careful option selection; use `--file-ext` to opt in)
  - Added `shtm` (the short form of `shtml`, used for server-side includes)

## [5.1.6] - 2026-03-05

### Changed

* `collapseBooleanAttributes` now collapses `crossorigin="anonymous"` to `crossorigin`, since `anonymous` is the attribute’s default value (previously only `crossorigin=""` was collapsed)

## [5.1.5] - 2026-02-26

### Fixed

* Made sure preset options that require normalization (`minifyURLs`, `minifyCSS`, `minifyJS`, `minifySVG`, `caseSensitive`) are correctly converted; previously they were applied via `Object.assign` and bypassed normalization, causing a `TypeError` at runtime

## [5.1.4] - 2026-02-25

### Changed

* Replaced O(n²) global regex replacements (`[\s\S]*?` between fixed string delimiters) with O(n) `indexOf`-based loops in htmlparser.js (HTML comment and CDATA stripping inside stacked tags) and htmlminifier.js (`htmlmin:ignore` block extraction)
* Tightened the doctype regex from `[^>]+` to `[^<>]+`, preventing the match from spanning across `<!DOCTYPE` prefixes on adversarial input

## [5.1.3] - 2026-02-24

### Changed

* Eliminated Promise overhead for synchronous attribute normalization: `cleanAttributeValue` and `normalizeAttr` now return direct values instead of Promises when no async work (CSS/JS/URL minification, entity decoding) is required, and the start handler skips `Promise.all` entirely in that case
* Eliminated Promise overhead for synchronous text and comment nodes: The `chars` and `comment` handlers now detect upfront whether any async work is needed and take a fully synchronous path (returning `undefined` instead of a Promise) for the common case; the parser skips `await` accordingly
* Added `indexOf` fast path before the `htmlmin:ignore` regex, skipping the replace entirely for documents without ignore blocks
* Removed unused `identityAsync` utility function

## [5.1.2] - 2026-02-21

### Changed

* Improved hot-path performance by replacing regex tests with `Set.has()` lookups in `canCollapseWhitespace`/`canTrimWhitespace` and converting `isUriTypeAttribute`/`isNumberTypeAttribute` to `Map`/`Set` lookup tables
* Replaced `Array.includes()` scans in the character handler with an O(1) `pre`/`textarea` depth counter
* Parallelized per-attribute normalization with `Promise.all`, benefiting HTML with inline CSS/JS/URL minification enabled
* Fixed spurious `indexOf("undefined")` searches when no `htmlmin:ignore` blocks are present

## [5.1.1] - 2026-02-15

### Changed

* Lazy-loaded `entities` dependency (only loaded when `decodeEntities` is enabled), improving cold-start performance
* Excluded browser demo bundle from npm package, reducing published tarball size

## [5.1.0] - 2026-02-13

### Added

* Added `cacheSVG`/`--cache-svg` option to configure the SVG cache size

### Changed

* Replaced built-in SVG optimizations by implementing [SVGO](https://svgo.dev/) integration for `minifySVG`, producing smaller SVG output
  - `minifySVG: true` now runs SVGO with its defaults
  - `minifySVG: { … }` passes a custom SVGO configuration object
  - **Migration:** If you passed custom options to `minifySVG`, replace them with an [SVGO config](https://svgo.dev/docs/preset-default/); old options are silently ignored

## [5.0.6] - 2026-02-12

### Changed

* Tightened package documentation

## [5.0.5] - 2026-02-10

### Fixed

* Fixed `</p>` end tag being incorrectly omitted inside custom element parents (per [spec](https://html.spec.whatwg.org/multipage/syntax.html#optional-tags), `</p>` cannot be omitted when the parent is an autonomous custom element)

## [5.0.4] - 2026-02-06

### Changed

* Outsourced benchmarks (now handled [in separate repository](https://github.com/j9t/minifier-benchmarks)) and refactored backtest
* Updated benchmarks-related documentation

## [5.0.3] - 2026-02-04

### Fixed

* Fixed empty elements with `id` attributes being incorrectly removed when `removeEmptyElements` was enabled (elements with IDs must be preserved as they serve as navigation targets, JavaScript selectors, and accessibility landmarks)
* Fixed duplicate attributes being preserved in output (per HTML spec, when an attribute appears multiple times, [only the first occurrence is kept](https://html.spec.whatwg.org/multipage/parsing.html#attribute-name-state); duplicates are now removed during minification)

## [5.0.2] - 2026-02-03

### Fixed

* Fixed SVG and MathML elements being incorrectly removed when `removeEmptyElements` was enabled (foreign content is now excluded from empty element removal; HTML content inside `<foreignObject>` and `<annotation-xml>` is correctly processed as HTML)
* Fixed `parseRegExp` not extracting flags from regex strings (e.g., `/pattern/gi` now correctly creates a case-insensitive global regex)

### Changed

* Deduplicated option definitions and `parseRegExp` between CLI, library, and web demo into shared modules (src/lib/option-definitions.js, src/lib/utils.js)

## [5.0.1] - 2026-02-02

### Fixed

* Fixed `<tbody>` (and other table section) start tags being incorrectly stripped when `removeOptionalTags` and `includeAutoGeneratedTags: false` (new default) were both active

## [5.0.0] - 2026-02-02

### Added

* Added CLI shortcut flags for directory and preset options: `-I` (`--input-dir`), `-O` (`--output-dir`), `-X` (`--ignore-dir`), `-f` (`--file-ext`), `-p` (`--preset`)
* Added `customAttrAssign`, `customAttrCollapse`, `ignoreCustomComments`, and `inlineCustomElements` options to the web demo

### Changed

[The following reads more complicated than it is. Consider going through [the brief upgrade guide](https://web.archive.org/web/20260626175248/https://meiert.com/blog/html-minifier-next-5/).]

* **BREAKING:** Directory mode (`--input-dir`) now defaults to processing only `.html`, `.htm`, `.xhtml`, and `.shtml` files instead of all files
  - To process all files, use `--file-ext='*'`; to process specific extensions, use `--file-ext=html,php,twig` (replaces defaults)
  - **Migration:** If you relied on the previous “all files” default, set `fileExt` in your config or specify extensions for `--file-ext`
* **BREAKING:** `includeAutoGeneratedTags` now defaults to `false`, that is, the minifier no longer inserts closing tags that weren’t in the source (e.g., auto-generated `</p>`, `</option>`)
  - **Migration:** If you need the old normalizing behavior, set `includeAutoGeneratedTags: true` in your config or pass `--include-auto-generated-tags`
* **BREAKING:** Removed the `html5` option; “HTML5” parsing is now always active, and the legacy HTML 4 inline/block nesting mode no longer available
  - **Migration:** Remove `html5: true` from your config (it’s now the only behavior); if you relied on `html5: false`, review your output for changes in element nesting
* **BREAKING:** `sortClassName` was renamed to `sortClassNames`
  - **Migration:** If using `sortClassName`, rename to `sortClassNames`
* **BREAKING:** Revised `conservative` and `comprehensive` presets
  - `conservative`: Added `caseSensitive`, `processConditionalComments`; removed `continueOnParseError`, `decodeEntities`, `minifyURLs`, `noNewlinesBeforeTagClose`
  - `comprehensive`: Added `collapseAttributeWhitespace`; removed `caseSensitive`, `noNewlinesBeforeTagClose`, `sortAttributes`, `sortClassNames`
  - **Migration:** If you rely on specific preset behavior, override individual options as needed (e.g., `{ preset: 'conservative', decodeEntities: true }`)
* **BREAKING:** Replaced `relateurl` dependency with a built-in URL minifier using Node’s WHATWG `URL` API
  - The `minifyURLs` option still accepts `true`, a string (site URL), `{ site: '…' }`, or a custom function
  - relateurl-specific options (e.g., `removeAuth`, `removeEmptyQueries`, `ignore_www`, `schemeRelative`) are no longer supported
  - **Migration:** If you passed relateurl-specific options via `minifyURLs: { site: '…', removeAuth: true, … }`, remove unsupported properties; only `site` is accepted
* Replaced `change-case` dependency with inline case conversion for CLI option names
* Replaced string slicing with sticky (`y` flag) regex matching in the HTML parser, reducing memory allocations on large inputs
* Added next-tag lookahead caching to avoid re-parsing the same tag twice during whitespace context detection
* Checked on and removed unused dependencies

## [4.19.1] - 2026-01-29

### Fixed

* Updated CommonJS preset example to use `{ preset: 'comprehensive' }` instead of `getPreset()`

### Changed

* Removed `CI=true` environment variable detection for cache size defaults; use `cacheCSS`/`cacheJS` options or `HMN_CACHE_CSS`/`HMN_CACHE_JS` environment variables instead
* Documented SVG leading and trailing zero removal

## [4.19.0] - 2026-01-20

### Added

* Introduced configurable minification cache sizes for CSS and JavaScript
  - New `cacheCSS` and `cacheJS` options in config file and programmatic API, `--cache-css` and `--cache-js` CLI flags
  - Environment variable support: `HMN_CACHE_CSS` and `HMN_CACHE_JS`
  - Default: 500 entries (CSS/JS)

### Changed

* Refactored HTML parser to reduce string slicing operations, improving memory efficiency for large files
* Made HTML parser correctly handle quoted attributes exceeding 20 KB (e.g., large data URIs, inline assets) by searching the full document for attribute boundaries instead of the limited substring
* Simplified URL cache initialization by importing LRU directly in options module

## [4.18.0] - 2026-01-19

### Added

* New `mergeScripts` option to merge consecutive inline `<script>` elements into one (saves `</script><script>` overhead)
  - Only merges compatible scripts (same `type`, matching `async`/`defer`/`nomodule`/`nonce` attributes)
  - Does not merge external scripts (with `src` attribute)

### Changed

* SVG path optimization now removes leading zeros before decimal points (e.g., `0.5` → `.5`, `-0.25` → `-.25`)
* Empty `crossorigin` and `contenteditable` attributes now collapse to just the attribute name (e.g., `crossorigin=""` → `crossorigin`)
* Pre-compiled regex patterns for tag removal functions to avoid repeated allocation

## [4.17.2] - 2026-01-19

### Changed

* `collapseWhitespace` now trims single trailing newlines inside `<pre>` and `<textarea>` elements
  - Removes unintentional newlines often added by template engines before closing tags (e.g., `</code></pre>`)
  - Multiple consecutive newlines are preserved (likely intentional formatting)
  - Leading newlines and internal whitespace remain unchanged

## [4.17.1] - 2026-01-14

### Fixed

* Fixed `preset` option in programmatic API
  - Previously, users had to manually spread preset values using `getPreset()`: `minify(html, { ...getPreset('comprehensive') })`
  - Now the simpler syntax works as documented: `minify(html, { preset: 'comprehensive' })`

### Changed

* Removed aggressive `collapseInlineTagWhitespace` setting from `comprehensive` preset

## [4.17.0] - 2026-01-09

### Fixed

* Attribute quote preservation: The minifier now preserves the original quote style of attributes by default instead of always adding quotes
  - Quotes are added only when necessary (value contains spaces/special characters, or options like `removeTagWhitespace` require them for disambiguation)
  - The `removeAttributeQuotes` option continues to work as expected, actively removing quotes when safe
  - This update can change the output, but it’s not considered a breaking change in the sense that a minifier adding code is not considered typical behavior
* Fixed invalid HTML generation when using `preventAttributesEscaping: true` with `quoteCharacter` option
  - Previously, if `quoteCharacter` was set to a quote type that existed in the attribute value, the minifier would produce invalid HTML (e.g., `<p data='it's'>` where the apostrophe terminates the attribute early)
  - Now automatically switches to the opposite quote type when there’s a conflict, ensuring valid HTML output

### Changed

* Improved whitespace handling around hidden form elements
  - Smart default behavior now detects `<input type="hidden">` elements and collapses adjacent pure whitespace even in basic `collapseWhitespace` mode (safe optimization)
  - Infrastructure supports future optimizations for other non-rendering elements (`hidden` attribute, `aria-hidden="true"`, etc.)
* More JavaScript-related `type` attributes are being removed (`executableScriptsMimetypes`)
* Eliminated redundant filesystem call when resolving input directory paths (CLI)
* Audited, reformatted, and optimized code and documentation
* Optimized code, copy, and DX of web demo
* Extended HMN benchmarks config (to reflect all settings if possible, except `customAttrCollapse`, `maxInputLength`, `quoteCharacter`) and re-ran benchmarks
* Reworked tests

## [4.16.4] - 2025-12-31

### Changed

* Demo optimizations
  - Added `ignoreCustomFragments` field for template engine support
  - Improved error messages with automatic template syntax detection and pattern suggestions
* Added escaping notes for `ignoreCustomFragments` (config file, CLI, web demo, programmatic)

## [4.16.3] - 2025-12-27

### Changed

* `collapseAttributeWhitespace` optimizations
  - Reverted to two-pass regex approach
  - Added fast path check to skip regex when no whitespace exists
  - Pre-compiled regex patterns at module scope for faster execution
* `minifyURLs` optimization
  - Added LRU caching for URL minification results
  - Instance-specific caches ensure correct results for different site configurations
* `decodeEntities` optimization
  - Pre-compiled large entity regex pattern to module-level constant
  - Eliminates regex compilation overhead on every text node with entities
* `removeRedundantAttributes` optimization
  - Added fast-path early exit to skip expensive string operations for non-redundant attributes
  - Only normalizes attribute values when element–attribute combination can possibly be redundant
* Extracted duplicate regex pattern in SVG processing to module-level constant

## [4.16.2] - 2025-12-27

### Changed

* CSS/JS minification optimizations
  - Added in-flight promise caching to CSS minification
  - Skip URL processing when `minifyURLs` is disabled
  - Increased LRU cache size for better hit rates on medium-to-large sites

## [4.16.1] - 2025-12-26

### Changed

* Performance optimizations for sorting and whitespace handling
  - Optimized `sortClassName` and `sortAttributes` with single-pass algorithm
  - Optimized `collapseAttributeWhitespace` with single-pass regex replacement

## [4.16.0] - 2025-12-26

### Added

* Enhanced `minifySVG` with additional optimizations
  - Named color conversion: Converts hex colors to CSS named colors when shorter (`#808080` → `gray`, `#008080` → `teal`, etc.)
  - Identity transform removal: Removes transforms with no effect (`translate(0)`, `scale(1)`, `rotate(0)`, etc.)
  - Extended default attributes: Added 9 more removable SVG defaults (`clip-path="none"`, `marker-start="none"`, `filter="none"`, etc.)
  - Path data space optimization: Removes unnecessary spaces in path commands (`M 10 20 L 30 40` → `M10 20L30 40`)
  - Performance: Added LRU caching for numeric values, improving minification speed on SVG-heavy documents

### Changed

* Renamed numbered tests to make them more maintainable

## [4.15.2] - 2025-12-23

### Fixed

* Fixed library not converting string regex patterns from JSON config files to RegExp objects
  - When using the library directly (not CLI) with JSON configs containing regex patterns as strings (e.g., `"ignoreCustomFragments": ["<#[\\s\\S]*?#>"]`), patterns were not being converted to RegExp objects, causing broken minification
  - The CLI worked correctly because `normalizeConfig()` performed this conversion, but the library’s `processOptions()` did not
  - Affected options: `ignoreCustomFragments`, `ignoreCustomComments`, `customAttrAssign`, `customAttrSurround`, `customEventAttributes`, `customAttrCollapse`
  - Added automatic string-to-RegExp conversion in `processOptions()` for consistent behavior between CLI and library
  - Added regression tests for JSON config with string regex patterns

### Changed

* Updated benchmarks
  - Removed HTML Minifier Terser from comparison due to bugs and limitations that distort the results
  - Refactored benchmark execution to isolate crashes and ensure fair timing measurements
  - Added additional samples sites
  - Re-ran benchmarks

## [4.15.1] - 2025-12-23

### Fixed

* Fixed optional end tag removal to work correctly with custom elements (e.g., `</p>` can now be removed before closing custom element tags like `</md-list-item>`)
* Added test coverage for custom elements to ensure optional tag removal and whitespace handling work correctly within web components

## [4.15.0] - 2025-12-23

### Fixed

* Fixed web demo reset option

### Added

* Added `minifySVG` option for lightweight SVG-specific optimizations
  - Numeric precision reduction: Rounds coordinates and path data to configurable decimal places (default: 3)
  - Whitespace removal: Removes excess whitespace in numeric attribute values (`transform`, `points`, `viewBox`, etc.)
  - Color minification: Shortens hex colors (`#000000` → `#000`) and converts RGB to hex (`rgb(255,255,255)` → `#fff`)
  - Default attribute removal: Safely removes well-documented SVG default attributes (e.g., `fill-opacity="1"`, `stroke-linecap="butt"`)
  - Configurable via object: `{ precision: 3, removeDefaults: true, minifyColors: true }`
  - Available in CLI via `--minify-svg` flag
  - Enabled by default in `comprehensive` preset
* Added comprehensive test suite with 13 SVG-specific test cases
* Added detailed SVG minification documentation to README

## [4.14.3] - 2025-12-21

### Fixed

* Fixed whitespace collapsing around inline text elements (`<a>`, `<strong>`, `<em>`, `<span>`, etc.) when using `collapseInlineTagWhitespace` option or `comprehensive` preset—meaningful spaces are now correctly preserved to prevent content changes

### Changed

* Improved installation and CLI examples

## [4.14.2] - 2025-12-21

### Changed

* Disabled `removeTagWhitespace` in HTML Minifier family benchmark settings, not to invalidate the output as indicated; re-ran benchmarks

## [4.14.1] - 2025-12-21

### Fixed

* Fixed `media="all"` corruption bug where attribute value was transformed to `media="a{top:0}"` when `minifyCSS` was enabled
* Added `media: 'all'` as default for `<link>`, `<meta>`, and `<source>` elements (HTML spec compliance)
* Improved `media` attribute handling to skip CSS minification for simple media types (`all`, `screen`, `print`), only minifying actual media queries
* Fixed handling of invalid CSS in `style` attributes (e.g., `style="color: "`) to be treated as empty and removed when `removeEmptyAttributes` is enabled

## [4.14.0] - 2025-12-21

### Added

* Added support for [SWC](https://swc.rs/) as an alternative JavaScript minifier engine
  - New `engine` field in `minifyJS` option allows choosing between `'terser'` (default) or `'swc'`
  - Fully backwards compatible—defaults to Terser when `engine` is not specified
  - Hybrid strategy automatically uses Terser for inline event handlers (which require bare return statements) and SWC for script blocks
  - `@swc/core` is an optional peer dependency—install separately to use: `npm i @swc/core`

## [4.13.0] - 2025-12-20

### Changed

* Improved `sortAttributes` performance with LRU caching
* Optimized `collapseWhitespace` with fast-path checks

## [4.12.3] - 2025-12-19

### Changed

* Refactored htmlminifier.js into modular architecture (src/lib/*)
  - Refactored comments for brevity and consistency

## [4.12.2] - 2025-12-18

### Fixed

* Fixed misleading documentation about JSON-LD minification
  - Clarified that JSON script types are minified automatically without configuration
  - Documented that `processScripts` is only for HTML template script types, not JSON

### Added

* Added automatic minification support for additional JSON MIME types:
  - `application/problem+json` (RFC 7807 error responses)
  - `application/merge-patch+json` (RFC 7396 merge patches)
  - `application/json-patch+json` (RFC 6902 JSON patches)

## [4.12.1] - 2025-12-18

### Fixed

* Fixed MathML self-closing elements losing their closing slashes
  - MathML elements now receive the same treatment as SVG elements, preserving case-sensitivity and self-closing slashes

## [4.12.0] - 2025-12-17

### Fixed

* Fixed CLI not completing when using `--minify-css`, `--minify-js`, or `--minify-urls` with file arguments (Commander was consuming filenames as option values)
* Fixed CLI not properly validating input directory existence, causing silent failures in dry mode

### Changed

* Implemented parallel file processing with bounded concurrency (up to 8 workers based on CPU count)
* Added lazy-loading for minifier module to reduce CLI cold-start overhead
* Optimized URL minification with fast-path guards and cached relateurl instances
* Added LRU memoization for class name sorting
* Consolidated and fine-tuned cache
* Adjusted HTML Minifier benchmarks settings (`sort*` settings do not change minification outcome itself) and re-ran benchmarks

## [4.11.1] - 2025-12-17

### Fixed

* Fixed `sortAttributes` and `sortClassName` causing HTML corruption when used with `htmlmin:ignore` comments or `ignoreCustomFragments` (template syntax)
* Prevented invalid HTML output when using `decodeEntities: true` with `preventAttributesEscaping: true` for attributes containing quotes (e.g., JSON data)
* Fixed `preventAttributesEscaping` potentially producing invalid HTML when value contains both quote types; now forces escaping to ensure valid output (setting is ignored when necessary)

### Changed

* Optimized `sortAttributes` and `sortClassName` by pre-compiling regex patterns and reusing them instead of creating new patterns on every call
* Tightened HTML Minifier benchmarks settings (in the spirit of all minifiers using the most aggressive—but valid—settings)

## [4.11.0] - 2025-12-17

### Added

* Added `collapseAttributeWhitespace` option to trim leading and trailing attribute value whitespace and to collapse multiple whitespace characters into a single space

## [4.10.0] - 2025-12-16

### Changed

* Improved parser and token chain handler to speed up processing of large documents and batch processing
  - Implemented index-based parsing to eliminate string slicing overhead
  - Added WeakMap cache for attribute regex compilation to reduce setup overhead when parsing multiple documents with the same handler
  - Optimized line/column calculation to use single-pass loop instead of string splitting
  - Cached lowercased tag names on the stack to eliminate repeated `.toLowerCase()` calls during tag lookups
  - Replaced O(n²) algorithms in TokenChain with map-based O(n) implementations
  - Eliminated repeated `indexOf` and `splice` operations in token sorting by using position tracking and array rebuilding
* Improved benchmark handling and re-ran benchmarks

## [4.9.2] - 2025-12-14

### Changed

* Improved parser
  - Compute `nextTag` only when required by whitespace-collapse features, avoiding unnecessary regex parsing on text nodes
  - Add promise-aware handler calls (only `await` when a Promise is returned) to reduce overhead in synchronous pipelines
  - Cache lowercased tag names on the stack to avoid repeated `.toLowerCase()` during comparisons
* Improved minifier to skip entity decoding for text/attribute values that contain no `&`, avoiding needless work in the common case
* Updated benchmark dependencies, extended samples, and re-ran benchmarks

## [4.9.1] - 2025-12-14

### Changed

* Optimized whitespace collapsing between consecutive `htmlmin:ignore` placeholder comments
  - Automatically removes whitespace between consecutive `<!-- htmlmin:ignore -->` block pairs containing block-level HTML elements when `collapseWhitespace` is enabled
  - Preserves whitespace when blocks contain plain text or inline elements (e.g., `<span>`, `<b>`, `<a>`) to avoid changing semantic meaning
  - Respects existing context rules (`conservativeCollapse`, `<pre>` elements, etc.)
  - Improves compression efficiency for templates using multiple ignore blocks (e.g., Nunjucks, Jinja, ERB)
* Ensured automated dependency updates for benchmarks (via Dependabot)

## [4.9.0] - 2025-12-13

### Added

* Added `--ignore-dir` option to exclude directories from processing when using `--input-dir`
  - Accepts comma-separated directory patterns (e.g., `--ignore-dir=libs,vendor,node_modules`)
  - Supports both directory name matching (e.g., `libs` matches any directory named “libs”) and relative path matching (e.g., `static/libs` matches only that specific path)
  - Available in CLI and config files (`ignoreDir` property)
  - Config file supports both string (`"ignoreDir": "libs,vendor"`) and array (`"ignoreDir": ["libs", "vendor"]`) formats
  - CLI arguments override config file settings

## [4.8.3] - 2025-12-12

### Fixed

* Fixed `removeAttributeQuotes` adding unwanted space before closing tag when unquoted attribute values end with `/` (e.g., not to result in `<a href=/path/ >` but `<a href=/path/>`)

### Changed

* Added additional test coverage for `removeAttributeQuotes` option

## [4.8.2] - 2025-12-10

### Changed

* Pre-compiled regexes for common special elements (`script`, `style`, `noscript`) in HTML parser to eliminate regex creation overhead during parsing
* Lazy-load heavy dependencies (Terser, Lightning CSS) only when CSS/JS minification is enabled
* Optimized attribute quote counting by replacing two regex operations with single-pass character iteration
* Cached inline element sets to avoid redundant creation when no custom elements are configured
* Improved attribute processing by replacing O(n²) unshift operations with O(n) push and reverse (faster for elements with many attributes)

## [4.8.1] - 2025-12-10

### Changed

* Moved type definitions and JSDoc comments to follow standard practices
* Added extra context (link to Socket overview) to benchmark comparison table

## [4.8.0] - 2025-12-10

### Added

* Added `removeEmptyElementsExcept` option to preserve specific empty elements when `removeEmptyElements` is enabled
  - Accepts array of element specifications: simple tag names (e.g., `"td"`) or HTML-like markup with attributes (e.g., `"<span aria-hidden='true'>"`)
  - Supports double quotes, single quotes, and unquoted attribute values
  - When attributes are specified, all must match for preservation (additional attributes allowed)
  - Available in API, CLI (`--remove-empty-elements-except`), and web demo
  - Addresses use cases like preserving empty table cells or framework-required empty elements (e.g., Bulma navbar burger)

### Changed

* Made README and CLI documentation more consistent

## [4.7.1] - 2025-12-09

### Fixed

* Fixed CLI hanging indefinitely when processing empty HTML files
  - Root cause: Empty file content caused incorrect fallthrough to STDIN reading mode
  - Solution: Track whether files were provided as arguments independently of content

## [4.7.0] - 2025-12-07

### Changed

* Added 200-item LRU cache for CSS and JavaScript minification to avoid re-processing identical inline styles/scripts
* Optimized hot-path code for 5–15% faster minification: hoisted RegExp patterns, added fast-path checks for expensive operations, optimized string operations (`trimWhitespace`, whitespace detection, character escaping)
* Improved benchmark code quality and test parity: extracted `TEST_TIMEOUT` constant for reuse, added `--minify-urls` flag to both CLI invocations for accurate comparison between HTML Minifier Next and HTML Minifier Terser

## [4.6.3] - 2025-12-06

### Changed

* Added HTML Minifier Terser to benchmark comparison table for direct comparison with HMN’s original parent
* Added average processing time metrics to benchmarks showing performance across all minifiers
  - Displays average time per successful completion with success rate (e.g., “150 ms (10/10)”)
  - Fastest tool is determined by lowest average time across successful runs
  - Success rate is shown for transparency, allowing users to make informed decisions
* Added progress messages for download and processing phases
* Added verbose logging mode (`VERBOSE=true npm run benchmarks`) for debugging
* Updated all benchmark dependencies to latest versions

## [4.6.2] - 2025-12-05

### Changed

* Clarified `--no-html5` option behavior: enforces legacy inline/block nesting rules that may restructure modern HTML (e.g., moving `<figure>` outside `<a>` elements)

## [4.6.1] - 2025-12-01

### Fixed

* Fixed parser hang on HTML with massive attribute values (e.g., large SVG path data)
  - Limited attribute regex input to 20 KB to prevent catastrophic backtracking
  - Attributes exceeding 20 KB are extracted using manual string parsing (preserving all data)
  - Parser now gracefully handles pathological cases in SSR framework output
* Fixed `sortAttributes` incorrectly parsing JSON-LD script content as HTML
  - The `scan()` function (used for attribute sorting analysis) now only recursively processes `text/html` script content
  - JSON-LD and other non-HTML script types are correctly skipped during the scan phase
  - Prevents corruption when using `sortAttributes` with `processScripts: ["application/ld+json"]`

### Changed

* Improved parser error handling
  - Added line/column tracking for better error messages
  - Improved `continueOnParseError` to skip problematic characters instead of failing

## [4.6.0] - 2025-11-29

### Added

* Added automatic minification for JSON script tags
  - Supports `application/json`, `application/ld+json`, `application/manifest+json`, `application/vnd.geo+json`, `importmap`, and `speculationrules` script types
  - JSON is parsed and re-stringified to remove whitespace
  - When `continueOnMinifyError` is `true` (default), malformed JSON is logged and returned unchanged; when `false`, JSON parse errors throw, consistent with CSS/JS/URL minification

### Changed

* Added preset-related tests

## [4.5.2] - 2025-11-28

### Changed

* Added test coverage for bare returns with `customEventAttributes` option
  - Ensures compatibility with future JavaScript minifiers (oxc-minify, @swc/core) that may handle bare return statements differently than Terser
  - Covers return with function calls, conditional returns, multiple statements with returns, and early return guard patterns
  - Tests framework-specific event attributes (Angular `ng-click`, Vue `@click`, Alpine.js `x-on:click`) with bare returns

## [4.5.1] - 2025-11-28

### Changed

* Removed `conservativeCollapse` from `comprehensive` preset

## [4.5.0] - 2025-11-28

### Added

* Added preset system with two curated configurations:
  - `conservative`: Safe minification suitable for most projects (12 options including whitespace collapsing, comment removal, and doctype normalization)
  - `comprehensive`: More aggressive minification for greater file size reduction (22 options including all conservative options plus attribute quote removal, optional tag removal, class sorting, and more)
* Added `--preset <name>` CLI flag to use presets from command line
* Added `preset` configuration file option to use presets from config files
* Added “conservative” and “comprehensive” preset links to web demo UI
* Added priority system: presets are applied first, then config file options, then CLI flags (allowing preset customization)
* Exported `getPreset()`, `getPresetNames()`, and `presets` from main module for programmatic access

### Changed

* Added “Presets” section to README with usage examples and priority explanation
* Added `--preset` option to CLI options table in README
* Updated CLI help text to include preset option
* Fixed case in web demo

## [4.4.0] - 2025-11-26

### Added

* Added `partialMarkup` option to support minifying partial HTML fragments such as template includes and SSI fragments
  - Preserves stray end tags (closing tags without corresponding opening tags)
  - Prevents auto-closing of unclosed tags at the end of input
  - Useful for minifying HTML fragments that will be combined with other fragments later
* Added CLI flag `--partial-markup` to enable partial markup mode from command line
* Added `partialMarkup` option to web demo
* Added comprehensive test coverage for partial markup functionality

### Changed

* Updated “Working with invalid markup” section in README to reflect new partial markup support with examples
* Added JSDoc documentation for the `partialMarkup` option
* Added README documentation explaining partial markup use cases

## [4.3.1] - 2025-11-25

### Fixed

* Fixed CLI help text descriptions for `--no-html5`, `--no-include-auto-generated-tags`, and `--no-continue-on-minify-error` flags to correctly describe what the flags do when used, rather than describing the default behavior
* Updated README documentation to clarify the behavior of `html5` and `includeAutoGeneratedTags` options in both enabled and disabled states

### Changed

* Added .editorconfig file to standardize editor settings across the project (UTF-8 encoding, LF line endings, 2-space tabs, trailing whitespace trimming)
* Removed redundant pre-push git hook since tests already run on every commit via pre-commit hook

## [4.3.0] - 2025-11-24

### Added

* Added `continueOnMinifyError` option to control error handling during CSS, JavaScript, and URL minification. When set to `false`, minification errors will throw and may abort processing. When set to `true` (the default), the minifier attempts to recover from errors, preserving the original content when minification fails. This provides users with explicit control over error handling and helps ensure invalid syntax is not silently ignored when strict validation is needed
* Added CLI flag `--no-continue-on-minify-error` to disable error recovery from the command line
* Added test coverage including error scenarios across CSS, JavaScript, and URL minification

### Changed

* Enabled dynamic setting of Lightning CSS `errorRecovery` based on the `continueOnMinifyError` option (enabled when `continueOnMinifyError` is `true`, disabled when `false`)
* Added JSDoc documentation for the `continueOnMinifyError` option
* Updated documentation of the new option and its interaction with Lightning CSS error recovery
* Updated benchmark configuration to explicitly include the new option

## [4.2.2] - 2025-11-20

### Fixed

* Fixed demo to automatically minify when loading shared URLs with sample code

## [4.2.1] - 2025-11-20

### Changed

* Standardized error variable naming in catch blocks to consistently use `err` throughout the codebase (main source, CLI, and benchmarks)

## [4.2.0] - 2025-11-20

### Added

* Added shareable URL functionality to demo allowing users to bookmark and share minification configurations and code via URL hash fragments with LZ-String compression (supports ~2 KB of HTML with graceful fallback to options-only sharing for larger content)

## [4.1.1] - 2025-11-11

### Fixed

* Fixed TypeScript type definition for `minifyCSS` option to indicate that all Lightning CSS options are optional (wrapped `TransformOptions` with `Partial<>` to match runtime behavior where defaults are provided)

### Changed

* Updated dependencies to latest versions

## [4.1.0] - 2025-11-09

### Added

* Added official TypeScript type definitions generated from JSDoc comments, eliminating the need for the community-maintained `@types/html-minifier-next` package
* Added comprehensive inline documentation for all 50+ minifier options with default values and detailed descriptions
* Added TypeScript compiler as a build step to generate type definitions alongside the existing Rollup build process
* Added TypeScript type definition tests to verify type correctness and prevent regressions

### Changed

* Updated build process to clean the dist directory before each build via new `prebuild` script
* Added `@types/relateurl` as a dependency to ensure proper TypeScript type resolution for the `minifyURLs` option
* Updated test suite to include TypeScript type-checking as part of standard test run
* Added TypeScript configuration file (tsconfig.json) with modern compiler options for declaration generation
* Updated package exports to include TypeScript type definitions path

## [4.0.2] - 2025-11-05

### Fixed

* Fixed browser demo loading by using virtual module stub for Lightning CSS instead of externalizing
* Fixed “Select all” functionality to skip disabled options (CSS minification remains disabled)

### Changed

* Refreshed demo code and design

## [4.0.1] - 2025-11-05

### Changed

* Simplified build configuration to ESM bundle (for demo) and CommonJS (for npm package)
* Fixed browser demo build by disabling CSS minification option (Lightning CSS requires Node.js native bindings and cannot run in-browser)

### Removed

* Removed UMD bundles (htmlminifier.umd.bundle.js and minified variant) as they were undocumented and incompatible with Lightning CSS browser limitations

## [4.0.0] - 2025-11-05

### Changed

* **BREAKING:** Replaced unmaintained clean-css with [Lightning CSS](https://lightningcss.dev/) for CSS minification. This provides better minification and active maintenance, but introduces behavioral changes in CSS output:
  - Selector merging: Identical CSS rules are now merged (e.g., `p.a{color:red}p.b{color:red}` becomes `p.a,p.b{color:red}`)
  - Color normalization: Colors are optimized to shortest format (e.g., `white` becomes `#fff`)
  - Quote removal: Unnecessary quotes are removed from URLs (e.g., `url("image.png")` becomes `url(image.png)`)
  - Pseudo-element normalization: Double colons are normalized to single colons where applicable (e.g., `::before` becomes `:before`)
  - Property reordering: CSS properties may be reordered for better compression
  - Stricter validation: Invalid CSS (including HTML entities in CSS or CDATA markers) may be rejected and returned unminified
  - Previous clean-css options (e.g., `level`, `compatibility`, `format`) are no longer supported
* **BREAKING:** The `minifyCSS` option configuration has changed. Lightning CSS options differ from clean-css options. When passing an object to `minifyCSS`, use Lightning CSS configuration options:
  - `targets`: Browser targets for vendor prefix optimization (e.g., `{ chrome: 95, firefox: 90 }`)
  - `unusedSymbols`: Array of CSS identifiers to remove during minification
  - `errorRecovery`: Boolean to skip invalid CSS rules (disabled in Lightning CSS, but enabled by default in HMN)
  - `sourceMap`: Boolean to generate source maps
* Relocated CSS minification tests from html.spec.js to css+js.spec.js to clean up and consolidate test suites

#### Migration Notes

If you were passing configuration options to `minifyCSS`, review Lightning CSS documentation and update your configuration:

```js
// Before (clean-css)
minify(html, {
  minifyCSS: {
    level: 2,
    compatibility: 'ie8'
  }
});

// After (Lightning CSS)
minify(html, {
  minifyCSS: {
    targets: { ie: 11, chrome: 95, firefox: 90 } // Browser targets object
  }
});
```

To disable error recovery for strict CSS validation:

```js
minify(html, {
  minifyCSS: {
    errorRecovery: false // Disable error recovery (enabled by default in HMN)
  }
});
```

If you rely on specific CSS output formatting, review your CSS after upgrading as selector order and formatting may change due to better optimization.

## [3.2.2] - 2025-11-02

### Added

* Added `search` and `selectedcontent` elements to HTML element registry for complete minification support and proper optional tag removal

### Changed

* Added additional ruby-related test

## [3.2.1] - 2025-10-29

### Changed

* Restructured tests
* Added CSS and JS minification tests

## [3.2.0] - 2025-10-29

### Fixed

* Fixed numeric option validation to reject invalid input with clear error messages: now rejects non-numeric values (e.g., `--max-line-length=abc`), values with trailing characters (e.g., `--max-line-length=12abc`), and negative numbers (e.g., `--max-line-length=-50`) instead of silently accepting partial numeric prefixes
* Fixed JSON option parsing to properly detect and report malformed array-like inputs (e.g., `--minify-css=[bad, json]`) and JSON with leading whitespace
* Fixed race condition in config file loading by refactoring async option parser to synchronous path capture with explicit post-parse loading, ensuring config is fully loaded and normalized before any minification operations

### Added

* Added `--verbose`/`-v` flag to show active options and file statistics (also automatically enabled with `--dry`)
* Added progress indicator for directory processing in interactive terminals (shows file count and percentage completed; auto-disabled in non-TTY environments and when using `--verbose` or `--dry`)
* Added ESM config file support via dynamic import fallback (.mjs files and modules with `"type": "module"`)
* Documented and added tests for `--version`/`-V` flag

### Changed

* Listed CLI options in documentation
* Verbose mode now displays explicitly provided disabled options (e.g., `--no-html5` shows as `no-html5`)
* Restructured README
* Improved return value consistency in `processFile` function (now always returns stats object)
* Added tests for edge cases: EPIPE handling when piping to `head`, output directory nested in input directory (skip traversal logic), and symbolic link handling

## [3.1.0] - 2025-10-27

### Added

* Added `--dry`/`-d` flag for dry run mode to process and report statistics without writing output files

### Changed

* Improved CLI help text and enhanced README documentation for `-o, --output` flag, to clarify what it does and how it works
* Refactored CLI functionality by closing `-o` file streams, skipping symlinks and the output subtree in directory mode, and handling `EPIPE`
* Expanded CLI test coverage: STDIN/STDOUT piping, `-o` flag combinations, dry run error handling
* Added minifier tests: `maxInputLength` security option, CSS/JS error handling, `<dialog>` and `<search>` elements
* Enabled cross-platform CI testing (Ubuntu, macOS, Windows)

## [3.0.0] - 2025-10-16

### Changed

* **BREAKING:** The `removeRedundantAttributes` option now removes significantly more HTML default attribute values. This will result in more aggressive minification when this option is enabled, which may change existing output—keep an eye on CSS selectors, JavaScript queries, and tooling requirements. Newly removed default values include:
  - `autocorrect="on"`, `fetchpriority="auto"`, `loading="eager"`, `popovertargetaction="toggle"`
  - Specific element/attribute combinations: `<button type="submit">`, `<form enctype="application/x-www-form-urlencoded">`, `<form method="get">` (both previously supported, now reorganized), `<html dir="ltr">`, `<img decoding="auto">`, `<input colorspace="limited-srgb">`, `<input type="text">` (previously supported, now reorganized), `<marquee behavior="scroll">`, `<marquee direction="left">`, `<style media="all">`, `<textarea wrap="soft">`, `<track kind="subtitles">`

## [2.1.8] - 2025-10-14

### Fixed

* Fixed HTML parser incorrectly handling `<dt>` and `<dd>` elements when optional closing tags are already omitted in source markup, preventing accumulation of remnant closing tags in output

## [2.1.7] - 2025-10-10

### Changed

* Migrated test suite from Jest to native Node.js `node:test` runner
* Removed glob dependency overrides (no longer needed without Jest)

## [2.1.6] - 2025-10-07

### Added

* Added support for HTML Ruby Markup Extensions ([June 2024 draft](https://www.w3.org/TR/2024/WD-html-ruby-extensions-20240627/)) to handle extended ruby annotation markup
* Added `dialog` and `search` elements to `<p>` end tag omission rules per current HTML specification

### Changed

* Updated ruby element tag omission logic to correctly handle all conforming elements: `<ruby>`, `<rp>`, `<rt>`, `<rb>`, `<rtc>`
* Improved optional tag removal for ruby elements when `removeOptionalTags` and `collapseWhitespace` options are enabled
* Enhanced whitespace handling to preserve `optionalEndTag` tracking through collapsible whitespace (unless `conservativeCollapse` is enabled)

## [2.1.5] - 2025-09-29

### Fixed

* Fixed issue with `<tfoot>` and `<tbody>` elements breaking HTML structure in nested tables, by ensuring table element closing only occurs within the current table scope

## [2.1.4] - 2025-09-20

### Changed

* Replaced Alpine.js npm dependency with CDN for demo page to reduce dev dependencies
* Improved demo safety by not marking unsafe options by default (to prevent invalid HTML output)

## [2.1.3] - 2025-09-14

### Changed

* Cleaned up .gitignore file

## [2.1.2] - 2025-09-13

### Changed

* Added linting enforcement to pre-commit hooks to ensure code quality
* Renamed workflow files for clarity: main.yaml → tests.yml, pages.yml → github-pages.yml

### Removed

* Removed orphaned .lintstagedrc.yml file left from Husky refactoring cleanup
* Removed non-functional .github/workflows/benchmarks.yml workflow

## [2.1.1] - 2025-09-13

### Fixed

* Fixed demo not loading in modern browsers due to missing JSON import assertion
* Fixed demo numeric inputs incorrectly rejecting “0” values
* Improved demo numeric input validation and error handling with explicit radix

## [2.1.0] - 2025-09-13

### Added

* Enabled commit message validation using commitlint via commit-msg hook
* Configured flexible commitlint rules supporting both conventional and natural language commit styles

### Changed

* Replaced Husky with native Git hooks for development workflow
* Migrated from Husky-managed Git hooks to native .githooks/ directory
* Updated `prepare` script to configure Git hooks path automatically
* Maintained identical pre-commit and pre-push test execution
* Simplified development setup with zero external dependencies for Git hooks

### Removed

* Removed Husky dependency (2.4kB package size reduction)
* Removed .husky/ directory in favor of .githooks/
* Removed unused `commitlint-config-non-conventional` dependency

## [2.0.0] - 2025-09-12

### Added

* Added `@eslint/js` to development dependencies for improved linting

### Changed

* **BREAKING:** Removed `HTMLtoXML` and `HTMLtoDOM` functions from the public API; these XML-related functions were outdated and no longer relevant to the library’s focus on HTML minification
* **BREAKING:** Deep imports to internal modules are no longer supported—use the main export instead of importing from specific source files
* Updated comment references from “HTML5 elements” to “HTML elements” for accuracy
* Streamlined codebase by removing unused utility functions
* Updated package exports to enforce clean API boundaries
* Cleaned up package.json by removing unused dependencies
* Improved code maintainability by removing legacy XML-related code

### Removed

* Removed unused HTML conversion functions (`HTMLtoXML`, `HTMLtoDOM`)
* Removed deprecated development dependencies: `is-ci`, `lint-staged`