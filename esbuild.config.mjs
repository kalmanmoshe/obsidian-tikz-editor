import * as esbuild from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import postcss from 'postcss';
import { createBuildOptions, editorSource } from './build-config.mjs';
import path from 'node:path';

const production = process.argv[2] === 'production';
const options = createBuildOptions({ production, fontOutlinesInStylesheet: production });
const notices = await Promise.all([
	readFile(new URL('./LICENSE', import.meta.url), 'utf8'),
	readFile(path.join(editorSource(production), 'LICENSE'), 'utf8'),
]);
const licenseBanner = '/*!\n' + notices.map(notice => notice.replace(/\r\n/g, '\n').trim()).join('\n\n') + '\n*/';
const context = await esbuild.context({
	...options,
	banner: { js: licenseBanner },
	plugins: [
		...options.plugins,
		{
			name: 'write-plugin-files',
			setup(build) {
				build.onEnd(async result => {
					if (result.errors.length) return;
					const javascript = result.outputFiles.find(file => file.path.endsWith('.js'));
					const stylesheet = result.outputFiles.find(file => file.path.endsWith('.css'));
					if (!javascript || !stylesheet)
						throw new Error('Expected one JavaScript bundle and its stylesheet.');
					if (production && /\bcreateElement\s*\(\s*['"]script['"]|<script\b/i.test(javascript.text))
						throw new Error('Production JavaScript contains script-element construction.');
					const css = postcss.parse(stylesheet.text);
					css.walkRules(rule => {
						// Glyph data is retrieved from the document root by the bundled font loader.
						if (rule.selector === ':root' && rule.first?.prop?.startsWith('--tikz-editor-glyph-')) return;
						if (rule.parent?.type === 'atrule' && /keyframes$/i.test(rule.parent.name)) return;
						rule.selectors = rule.selectors.map(selector => {
							// Obsidian pane chrome is outside the embedded root and already namespaced.
							if (selector.includes('.tikz-editor-pane')) return selector;
							const scoped = selector.replace(
								/:root|:host|\bhtml\b|\bbody\b|#root/g,
								'.tikz-editor-root',
							);
							if (/^\[data-(color-scheme|canvas-invert|desktop-os)/.test(scoped))
								return `.tikz-editor-root${scoped}`;
							return scoped.startsWith('.tikz-editor-root')
								? scoped
								: `.tikz-editor-root.tikz-editor-root ${scoped}`;
						});
					});
					const cssText = css.toString();
					if (production && (javascript.contents.length > 5_000_000 || Buffer.byteLength(cssText) > 5_000_000)) {
						throw new Error('Both main.js and styles.css must fit in the 5 MB Obsidian Sync limit.');
					}
					await writeFile('styles.css', cssText);
					await mkdir('build', { recursive: true });
					await writeFile('build/metafile.json', JSON.stringify(result.metafile));
					await writeFile('main.js', javascript.contents);
					console.log(
						`main.js ${(javascript.contents.length / 1024 / 1024).toFixed(2)} MB, styles.css ${(Buffer.byteLength(cssText) / 1024 / 1024).toFixed(2)} MB, metafile.json ${(JSON.stringify(result.metafile).length / 1024).toFixed(1)} KB`,
					);
				});
			},
		},
	],
});
if (production) {
	try {
		await context.rebuild();
	} finally {
		await context.dispose();
	}
} else {
	await context.watch();
}
