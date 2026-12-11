/**
 * `/skills diagnostics`: a fullscreen list and inspector over the session's shared
 * SkillDiagnosticController.
 *
 * STUB: the original panel was built against the pre-19.4.9 immediate-mode TUI
 * component API (native node builders, ScrollView, hub-frame overlays, keybinding
 * hints), which upstream v19.4.9 replaced with the reactive pi-tui. Porting it to
 * the reactive API is tracked as follow-up work. The result/notice/option contracts
 * are kept verbatim so the host-side flow and a future port can be rebuilt against
 * them; see `slash-commands/skill-diagnostics-panel.ts` for the host seam.
 */
import type { SkillDiagnosticAnalysisRecord } from "../../extensibility/skill-diagnostic-controller";

/** How the panel closed; analyze and apply are performed by the host after its consent dialogs. */
export type SkillDiagnosticsPanelResult =
	| { readonly action: "close"; readonly selected: string | undefined }
	| {
			readonly action: "analyze";
			readonly selected: string;
			/** A plan some other client prepared; it is consented to and started as is. */
			readonly prepared: SkillDiagnosticAnalysisRecord | undefined;
	  }
	| { readonly action: "apply"; readonly selected: string; readonly record: SkillDiagnosticAnalysisRecord };

/** A one-off message shown above the inspector until the next key. */
export interface SkillDiagnosticsPanelNotice {
	readonly tone: "info" | "success" | "error";
	readonly text: string;
}

export interface SkillDiagnosticsPanelOptions {
	/** Skill name to select first; falls back to the first row when it is gone. */
	readonly initialName?: string;
	readonly notice?: SkillDiagnosticsPanelNotice;
	readonly done: (result: SkillDiagnosticsPanelResult) => void;
}
