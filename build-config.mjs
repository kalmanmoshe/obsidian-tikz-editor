import { build as bundleEditor } from 'esbuild';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';

const compress = promisify(brotliCompress);

export function editorSource(production) {
	const submodule = path.resolve('vendor/tikz-editor');
	if (!production && existsSync(path.join(submodule, 'node_modules/.package-lock.json'))) return submodule;
	return path.resolve('node_modules/tikz-editor');
}

function packedTexFonts(upstream, outlineAssets) {
	const fontDataDir = path.join(upstream, 'packages/core/src/text/tex/fonts/data');
	return {
		name: 'packed-tex-fonts',
		setup(build) {
			build.onLoad({ filter: /\.generated\.ts$/ }, async ({ path: file }) => {
				const relative = path.relative(fontDataDir, file).split(path.sep).join('/');
				if (relative !== 'computer-modern-ot1.generated.ts' &&
					!/^outlines\/(?!index\.)[^/]+\.generated\.ts$/.test(relative)) return;

				const source = await readFile(file, 'utf8');
				// The upstream generator emits JSON in a single-quoted string and escapes backslashes and apostrophes.
				const literal = /^(export (?:const COMPUTER_MODERN_OT1_FONTS = parseGeneratedTexFontTable|default parseGeneratedTexGlyphOutlines)\()'(.*)'\);$/m;
				const match = literal.exec(source);
				if (!match) throw new Error(`Unexpected generated TeX font format in ${file}`);
				const json = match[2].replace(/\\([\\'])/g, '$1');
				const packed = await compress(json, {
					params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
				});
				const data = packed.toString('base64');
				let payload = JSON.stringify(data);
				if (outlineAssets && relative.startsWith('outlines/')) {
					const name = '--tikz-editor-glyph-' + path.basename(relative, '.generated.ts');
					outlineAssets.set(name, data);
					payload = `getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(name)}).trim().slice(1, -1)`;
				}
				return {
					contents: `import { brotliDecompressSync } from 'node:zlib';
import { Buffer } from 'node:buffer';
${source.replace(literal, () => `${match[1]}brotliDecompressSync(Buffer.from(${payload}, 'base64')).toString('utf8'));`)}`,
					loader: 'ts',
				};
			});
		},
	};
}

/** Shared production/test bundling: all editor code stays inside its entry bundle. */
export function createBuildOptions({
	entry = 'src/main.ts',
	outfile = 'main.js',
	production = true,
	fontOutlinesInStylesheet = false,
	outlineAssets,
} = {}) {
	const upstream = editorSource(production);
	const alias = Object.fromEntries(
		['core', 'lang-tikz', 'lezer-tex', 'lezer-tikz'].map(name => [
			`@tikz-editor/${name}`,
			path.join(upstream, 'packages', name, 'src', ...(name === 'core' ? [] : ['index.ts'])),
		]),
	);
	alias['@tikz-editor/app/embedding'] = path.join(upstream, 'packages/app/src/embedding/index.ts');
	alias['@tikz-editor/app/embedding/styles.css'] = path.join(upstream, 'packages/app/src/embedding/styles.css');
	for (const name of ['react', 'react-dom']) {
		alias[name] = path.resolve('node_modules', name);
	}
	return {
		entryPoints: [path.resolve(entry)],
		outfile,
		write: false,
		bundle: true,
		splitting: false,
		format: 'cjs',
		platform: 'browser',
		target: 'es2021',
		jsx: 'automatic',
		minify: production,
		sourcemap: production ? false : 'inline',
		metafile: true,
		alias,
		nodePaths: [path.join(upstream, 'node_modules')],
		external: [
			'obsidian',
			'electron',
			// Obsidian exposes these modules through the plugin loader. Keep the TikZ and TeX grammars bundled.
			'@codemirror/autocomplete',
			'@codemirror/commands',
			'@codemirror/language',
			'@codemirror/lint',
			'@codemirror/search',
			'@codemirror/state',
			'@codemirror/view',
			'@lezer/common',
			'@lezer/highlight',
			'@lezer/lr',
			'node:fs/promises',
			'node:buffer',
			'node:zlib',
		],
		define: {
			'process.env.NODE_ENV': JSON.stringify(production ? 'production' : 'development'),
			'import.meta.env.DEV': 'false',
			'import.meta.env.MODE': '"production"',
			'import.meta.env.BASE_URL': '"./"',
			'import.meta.env.TIKZ_EDITOR_VERSION': '"obsidian-compact"',
		},
		loader: {
			'.module.css': 'local-css',
			'.css': 'css',
			'.woff2': 'dataurl',
			'.woff': 'dataurl',
			'.ttf': 'dataurl',
			'.svg': 'dataurl',
			'.png': 'dataurl',
		},
		plugins: [
			...(production ? [packedTexFonts(upstream, outlineAssets)] : []),
			{
				name: 'embedded-react-and-hints',
				setup(build) {
					// A script element is never needed in the embedded renderer. Disable both
					// React's executable resources and its inert script JSX fallback.
					build.onLoad({ filter: /[/\\]react-dom[/\\]cjs[/\\]react-dom-client\.(production|development)\.js$/ }, async ({ path: file }) => {
						const source = await readFile(file, 'utf8');
						const scriptResource = /\b\w+\.createElement\("script"\)/g;
						const inertScript = /\b\w+ = \w+\.createElement\("div"\);\s+\w+\.innerHTML = "<script>\\x3c\/script>";\s+\w+ = \w+\.removeChild\(\s*\w+\.firstChild\s*\);/g;
						if ([...source.matchAll(scriptResource)].length !== 3 || [...source.matchAll(inertScript)].length !== 1) {
							throw new Error('React DOM script construction changed.');
						}
						const contents = source
							.replace(scriptResource, 'rejectScriptResource()')
							.replace(inertScript, 'rejectScriptResource();');
						return {
							resolveDir: path.dirname(file),
							contents: contents +
								'\nfunction rejectScriptResource() { throw new Error("Script elements are disabled in TikZ Editor."); }\n',
						};
					});
					build.onResolve({ filter: /^\.\/hint-memory$/ }, ({ importer }) => {
						if (path.basename(importer) === 'useCanvasTextEditSession.ts')
							return { path: path.resolve('src/editor/editingHints.ts') };
					});
				},
			},
			{
				name: 'isolated-editor-runtime',
				setup(build) {
					let editorCss = '';
					build.onResolve({ filter: /^virtual:isolated-editor$/ }, () => ({ path: 'runtime', namespace: 'isolated-editor' }));
					build.onResolve({ filter: /^virtual:isolated-editor-css$/ }, () => ({ path: 'styles', namespace: 'isolated-editor-css' }));
					build.onLoad({ filter: /.*/, namespace: 'isolated-editor' }, async () => {
						// Obsidian installs main.js and styles.css as a pair. Keep the compressed
						// outline data in the stylesheet so both files fit under the Sync limit.
						const fonts = fontOutlinesInStylesheet ? new Map() : undefined;
						const result = await bundleEditor(createBuildOptions({
							entry: 'src/editor/compact.tsx',
							outfile: 'editor-runtime.js',
							production,
							outlineAssets: fonts,
						}));
						const js = result.outputFiles.find(file => file.path.endsWith('.js')).text;
						editorCss = result.outputFiles.find(file => file.path.endsWith('.css')).text;
						if (fonts?.size) {
							editorCss += ':root{' + [...fonts].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
								.map(([name, data]) => `${name}:"${data}";`).join('') + '}';
						}
						return { contents: `import 'virtual:isolated-editor-css';
export function createEditorRuntime() {
const module = { exports: {} }; const exports = module.exports;
${js}
return module.exports;
}`, loader: 'js' };
					});
					build.onLoad({ filter: /.*/, namespace: 'isolated-editor-css' }, () => ({ contents: editorCss, loader: 'css' }));
				},
			},
			{
				name: 'compact-optional-features',
				setup(build) {
					build.onResolve({ filter: /pdf-asset-rasterizer$/ }, () => ({
						path: 'pdf-disabled',
						namespace: 'compact-optional',
					}));
					// The canvas shares the standalone app's command table. These export commands
					// belong to its File menu, which the Obsidian host never mounts.
					build.onResolve({ filter: /^\.\/export-commands$/ }, ({ importer }) => {
						if (path.basename(importer) === 'editor-command-runtime.ts')
							return { path: 'standalone-exports', namespace: 'compact-optional' };
					});
					// These converters require standalone file dialogs or native clipboard formats.
					build.onResolve({ filter: /^(pptx2tikz|ipe2tikz|keynote-clipboard)$/ }, ({ path }) => ({
						path,
						namespace: 'compact-optional',
					}));
					// The overlay menu only uses FlexLayout when a standalone dock is mounted.
					build.onResolve({ filter: /^flexlayout-react$/ }, ({ importer }) => {
						if (path.basename(importer) === 'useDeckOverlayContextMenu.tsx')
							return { path: 'flexlayout-react', namespace: 'compact-optional' };
					});
					// The host already disables documentation hover lookup.
					build.onResolve({ filter: /^\.\/tikz-docs$/ }, ({ importer }) => {
						if (path.basename(importer) === 'SourcePanel.tsx')
							return { path: 'tikz-docs', namespace: 'compact-optional' };
					});
					build.onLoad({ filter: /^tikz-docs$/, namespace: 'compact-optional' }, () => ({
						contents: 'export async function lookupTikzDocEntry() { return null; }',
					}));
					build.onLoad({ filter: /^flexlayout-react$/, namespace: 'compact-optional' }, () => ({
						contents: 'export const Actions = { selectTab() { throw new Error("The standalone dock is unavailable in Obsidian."); } };',
					}));
					build.onLoad({ filter: /.*/, namespace: 'compact-optional' }, ({ path: feature }) => {
						const exports = {
							'pdf-disabled': ['rasterizePdfAsset', 'openPdfDocument'],
							'standalone-exports': ['copySvgMarkup', 'exportPdfDownload', 'exportStandaloneLatexDownload'],
							pptx2tikz: ['parse', 'convertSlidesToTikZ', 'parseClipboardGVML', 'convertSlideToTikZ'],
							ipe2tikz: ['convertIpeToTikz'],
							'keynote-clipboard': ['toTikzFromClipboard'],
						}[feature];
						const async = feature === 'pdf-disabled' || feature === 'standalone-exports' ? 'async ' : '';
						return {
							contents: exports.map(name =>
								`export ${async}function ${name}() { throw new Error(${JSON.stringify(`${name} is unavailable in the Obsidian editor.`)}); }`,
							).join('\n'),
						};
					});
				},
			},
		],
	};
}
