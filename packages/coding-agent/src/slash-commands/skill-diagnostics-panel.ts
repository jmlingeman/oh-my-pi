import type { InteractiveModeContext } from "../modes/types";

/**
 * `/skills diagnostics` host flow.
 *
 * STUB: the interactive panel this drove was built against the pre-19.4.9 TUI
 * component API and is pending a port to the reactive pi-tui (see
 * `modes/components/skill-diagnostics-panel.ts` for the kept contracts). The
 * command stays registered and explains the gap instead of opening a dead
 * overlay; the web UI's skill-diagnostics view is unaffected.
 */
export function runSkillDiagnosticsPanel(ctx: InteractiveModeContext): void {
	ctx.showStatus(
		"Skill diagnostics panel is unavailable in this build (pending port to the reactive TUI); use the web UI or reopen after the port.",
	);
}
