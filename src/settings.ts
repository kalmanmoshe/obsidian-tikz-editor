import { PluginSettingTab, Setting } from 'obsidian';
import type TikzEditorPlugin from './main';

export interface TikzEditorSettings {
	liveEditing: boolean;
}

export function readSettings(value: unknown): TikzEditorSettings {
	const saved = value && typeof value === 'object' ? value as Record<string, unknown> : {};
	return { liveEditing: typeof saved.liveEditing === 'boolean' ? saved.liveEditing : false };
}

export class TikzEditorSettingTab extends PluginSettingTab {
	constructor(private plugin: TikzEditorPlugin) {
		super(plugin.app, plugin);
	}

	getSettingDefinitions() {
		return [{
			name: 'Live editing',
			desc: 'Apply code block changes to the note as you edit. Turn off to review changes before confirming. Cancel discards the session’s changes in either mode.',
			render: (setting: Setting) => {
				setting.addToggle(toggle => toggle
					.setValue(this.plugin.settings.liveEditing)
					.onChange(enabled => this.plugin.setLiveEditing(enabled)));
			},
		}];
	}

	// Obsidian versions before 1.13 render settings through display().
	display(): void {
		this.containerEl.empty();
		for (const { name, desc, render } of this.getSettingDefinitions()) {
			render(new Setting(this.containerEl).setName(name).setDesc(desc));
		}
	}
}
