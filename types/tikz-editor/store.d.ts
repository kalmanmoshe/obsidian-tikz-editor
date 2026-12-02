// Editor store types used by the Obsidian host when the Git submodule is absent.
export type CanvasTransform = {
	translateX: number;
	translateY: number;
	scale: number;
};

type CanvasView = {
	showGrid: boolean;
	showRulers: boolean;
};

export type CanvasPreferences = {
	canvasViewPreferences: {
		tikz: CanvasView;
		beamer: CanvasView;
	};
	showDocumentBounds: boolean;
	showGuides: boolean;
	showTransparencyGrid: boolean;
	snapModes: {
		grid: boolean;
		guides: boolean;
		points: boolean;
		gaps: boolean;
	};
	fitToContentModeActive: boolean;
};
