// The isolated runtime gets its own recorder for the editor it mounts.
let recordHint: (id: string) => boolean;

export function setHintRecorder(recorder: (id: string) => boolean): void {
	recordHint = recorder;
}

export function hintAppears(hint: { id: string }): boolean {
	return recordHint(hint.id);
}
