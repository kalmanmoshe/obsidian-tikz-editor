// Environment values provided by the Obsidian esbuild configuration.
interface ImportMeta {
	readonly env: {
		readonly DEV: boolean;
		readonly MODE: string;
		readonly BASE_URL: string;
		readonly TIKZ_EDITOR_VERSION: string;
	};
}

declare module '*.module.css' {
	const classes: Readonly<Record<string, string>>;
	export default classes;
}
