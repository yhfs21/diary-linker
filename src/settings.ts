import {App, FuzzySuggestModal, Notice, PluginSettingTab, Setting, TFile, TFolder} from "obsidian";
import DiaryLinkerPlugin from "./main";

export interface DiaryLinkerSettings {
	diaryFolder: string;
	templateFolder: string;
	templatePath: string;
}

export const DEFAULT_TEMPLATE_FOLDER = "Templates";

export const DEFAULT_SETTINGS: DiaryLinkerSettings = {
	diaryFolder: "Diary",
	templateFolder: DEFAULT_TEMPLATE_FOLDER,
	templatePath: ""
};

export function resolveTemplateFolder(settings: DiaryLinkerSettings): string {
	const normalized = settings.templateFolder
		.trim()
		.replace(/\\/g, "/")
		.replace(/^\/+|\/+$/g, "");
	return normalized || DEFAULT_TEMPLATE_FOLDER;
}

export class DiaryLinkerSettingTab extends PluginSettingTab {
	plugin: DiaryLinkerPlugin;

	constructor(app: App, plugin: DiaryLinkerPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Diary folder")
			.setDesc("Root folder for diary notes")
			.addText((text) => text
				.setPlaceholder("Daily")
				.setValue(this.plugin.settings.diaryFolder)
				.onChange((value) => {
					void this.updateDiaryFolder(value);
				})
			);

		new Setting(containerEl)
			.setName("Template folder")
			.setDesc("Folder that contains your template notes")
			.addText((text) => text
				.setPlaceholder(DEFAULT_TEMPLATE_FOLDER)
				.setValue(this.plugin.settings.templateFolder)
				.onChange((value) => {
					void this.updateTemplateFolder(value);
				})
			);

		const templateSetting = new Setting(containerEl)
			.setName("Template note")
			.setDesc("Pick a template from the template folder (must include {{diary-link}})");

		let setTemplateValue: ((value: string) => void) | null = null;
		templateSetting.addText((text) => {
			text.inputEl.setAttr("readonly", "true");
			setTemplateValue = (value: string) => {
				text.setValue(value);
			};
			return text
				.setPlaceholder("Templates/YourTemplate.md")
				.setValue(this.plugin.settings.templatePath)
				.onChange((value) => {
					void this.updateTemplatePath(value);
				});
		});

		templateSetting.addButton((button) => {
			button.setButtonText("Choose");
			button.onClick(() => {
				const modal = new TemplatePickerModal(this.app, resolveTemplateFolder(this.plugin.settings), (file) => {
					this.plugin.settings.templatePath = file.path;
					this.plugin.diaryService.updateSettings(this.plugin.settings);
					setTemplateValue?.(file.path);
					void this.plugin.saveSettings();
				});
				modal.open();
			});
		});
	}

	private async updateDiaryFolder(value: string): Promise<void> {
		this.plugin.settings.diaryFolder = value.trim();
		this.plugin.diaryService.updateSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}

	private async updateTemplateFolder(value: string): Promise<void> {
		this.plugin.settings.templateFolder = value.trim();
		this.plugin.diaryService.updateSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}

	private async updateTemplatePath(value: string): Promise<void> {
		this.plugin.settings.templatePath = value.trim();
		this.plugin.diaryService.updateSettings(this.plugin.settings);
		await this.plugin.saveSettings();
	}
}

class TemplatePickerModal extends FuzzySuggestModal<TFile> {
	private templateFolder: string;
	private onChoose: (file: TFile) => void;

	constructor(app: App, templateFolder: string, onChoose: (file: TFile) => void) {
		super(app);
		this.templateFolder = templateFolder;
		this.onChoose = onChoose;
		this.setPlaceholder("Select a template note");
	}

	getItems(): TFile[] {
		const templatesFolder = this.app.vault.getAbstractFileByPath(this.templateFolder);
		if (!(templatesFolder instanceof TFolder)) {
			new Notice(`Template folder not found: ${this.templateFolder}`);
			return [];
		}

		const files: TFile[] = [];
		this.walkFolder(templatesFolder, files);
		return files;
	}

	getItemText(item: TFile): string {
		return item.path;
	}

	onChooseItem(item: TFile): void {
		this.onChoose(item);
	}

	private walkFolder(folder: TFolder, files: TFile[]): void {
		for (const child of folder.children) {
			if (child instanceof TFile) {
				files.push(child);
			} else if (child instanceof TFolder) {
				this.walkFolder(child, files);
			}
		}
	}
}
