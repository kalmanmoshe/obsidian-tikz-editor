import type { ReactElement } from 'react';
import type { CanvasPreferences, CanvasTransform } from './store';

// The embedding API consumed by the host. The production build resolves the
// submodule's implementation and types ahead of this source-only declaration.
export type ToolMode =
	| 'select' | 'magnify' | 'addBucket' | 'addNode' | 'addMatrix' | 'addShape'
	| 'addPath' | 'addFreehand' | 'addLine' | 'addGrid' | 'addRect' | 'addEllipse'
	| 'addCircle' | 'addArrow' | 'addBezier';

type EditorAction =
	| { type: 'UNDO' | 'REDO' | 'REQUEST_FIT_TO_CONTENT' }
	| { type: 'SET_TOOL_MODE'; mode: ToolMode }
	| { type: 'SET_ACTIVE_ROOT'; rootId: string | null }
	| { type: 'SET_CANVAS_VIEW_PREFERENCES'; preferences: CanvasPreferences }
	| { type: 'SET_CANVAS_TRANSFORM'; transform: CanvasTransform };

type Dispatch = (action: EditorAction) => void;

// Scene and edit handles are opaque to the host. It passes them back to the
// editor's selection command without inspecting or constructing them.
declare const sceneType: unique symbol;
declare const editHandleType: unique symbol;
type Scene = { readonly [sceneType]: true };
type EditHandle = { readonly [editHandleType]: true };

interface EditorState extends CanvasPreferences {
	source: string;
	sourceRevision: number;
	toolMode: ToolMode;
	activeRootId: string | null;
	activeDocumentId: string;
	selectedElementIds: ReadonlySet<string>;
	canvasTransform: CanvasTransform;
	snapshot: {
		source: string | null;
		figures: readonly { id: string }[];
		semanticResult: { scene: Scene } | null;
		editHandles: readonly EditHandle[];
	};
	dispatch: Dispatch;
}

export declare const useEditorStore: {
	<T>(select: (state: EditorState) => T): T;
	getState(): EditorState;
	subscribe(listener: (state: EditorState, previous: EditorState) => void): () => void;
};

export declare function CanvasPanel(): ReactElement | null;
export declare function SourcePanel(): ReactElement | null;
export declare function InspectorPanel(): ReactElement | null;

interface EditorSessionOptions {
	source: string;
	host: { root: HTMLElement; overlayRoot?: HTMLElement; documentationEnabled?: boolean };
	platform: {
		id: string;
		persistence?: { load(key: string): string | null; save(key: string, value: string): void };
		clipboard?: { readText?(): Promise<string>; writeText?(text: string): Promise<void> };
	};
}

export declare function createEditorSession(options: EditorSessionOptions): {
	getSource(): string;
	dispose(): void;
};

export declare function useEditorComputation(onError: (message: string) => void): string | null;

export declare function deleteSelection(context: {
	source: string;
	documentId?: string;
	sourceRevision?: number;
	activeRootId?: string | null;
	snapshotSource: string | null;
	scene: Scene | null;
	editHandles: readonly EditHandle[];
	selectedElementIds: ReadonlySet<string>;
	dispatch: Dispatch;
}): boolean;

export declare function editorActiveElement(): Element | null;
export declare function editorOwnsEvent(event: Event): boolean;

export interface SourceEditorHistory {
	undo(): boolean;
	redo(): boolean;
	focus(): void;
}

export declare function sourceEditorHistoryFor(element: Element | null): SourceEditorHistory | null;
