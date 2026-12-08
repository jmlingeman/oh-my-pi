import { afterEach, describe, expect, it, vi } from "bun:test";
import { AsyncJobManager } from "@oh-my-pi/pi-coding-agent/async/job-manager";
import { Settings } from "@oh-my-pi/pi-coding-agent/config/settings";
import { AgentRegistry } from "@oh-my-pi/pi-coding-agent/registry/agent-registry";
import type { ExecutorOptions } from "@oh-my-pi/pi-coding-agent/task/executor";
import * as executorModule from "@oh-my-pi/pi-coding-agent/task/executor";
import * as nameGenerator from "@oh-my-pi/pi-coding-agent/task/name-generator";
import type { VibeCli } from "@oh-my-pi/pi-coding-agent/tools/details/vibe";
import { VibeSessionRegistry } from "@oh-my-pi/pi-coding-agent/vibe/runtime";

import { finishedVibeRun, vibeParent } from "../helpers/Ucodingagen20";

/** Spawn one worker and capture the ExecutorOptions the vibe path hands the executor. */
async function spawnAndCaptureOptions(cli: VibeCli, settings: Settings, name?: string): Promise<ExecutorOptions> {
	const captured = Promise.withResolvers<ExecutorOptions>();
	vi.spyOn(executorModule, "runSubprocess").mockImplementation(async options => {
		captured.resolve(options);
		return finishedVibeRun(options);
	});

	const registry = VibeSessionRegistry.global();
	await registry.spawn(vibeParent(new AsyncJobManager({ onJobComplete: () => {} }), { settings }), {
		cli,
		name,
		prompt: "work",
	});
	return captured.promise;
}

describe("vibe worker spawn options", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		VibeSessionRegistry.resetGlobalForTests();
		AgentRegistry.resetGlobalForTests();
	});

	it.each([
		["good", "task", "anthropic/sonnet", undefined],
		["fast", "smol", "fast/hy3", undefined],
		["good", "task", "anthropic/sonnet", "openai-codex/sol"],
	] as const)(
		"preserves the %s worker's routing role unless a concrete override replaces it (%s)",
		async (cli, role, model, override) => {
			const options = await spawnAndCaptureOptions(
				cli,
				Settings.isolated({
					modelRoles: { default: "anthropic/opus", [role]: model },
					...(override && { "task.agentModelOverrides": { task: override } }),
				}),
			);
			expect(options.modelOverride).toEqual([override ?? model]);
			expect(options.modelRole).toBe(override ? undefined : role);
		},
	);

	it("hands the worker the parent session's skill list through the visibility resolver", async () => {
		// The bundled vibe workers set no visibility frontmatter, so the child
		// receives every skill as a copy: listing intact, never the parent's
		// object identities, and no autoloads. Pins the `#buildSpawnOptions`
		// wiring (`resolveAgentSkills` / `resolveAgentAutoloadSkills`) as
		// reachable behavior rather than dead consistency lines.
		const parentSkills = [
			{ name: "alpha", description: "a", filePath: "/skills/alpha/SKILL.md", baseDir: "/skills", source: "user" },
			{
				name: "secret",
				description: "s",
				filePath: "/skills/secret/SKILL.md",
				baseDir: "/skills",
				source: "user",
				hide: true,
			},
		];
		const captured = Promise.withResolvers<ExecutorOptions>();
		vi.spyOn(executorModule, "runSubprocess").mockImplementation(async options => {
			captured.resolve(options);
			return {
				index: 0,
				id: options.id,
				agent: options.agent.name,
				agentSource: "bundled",
				task: options.task,
				exitCode: 0,
				output: "done",
				stderr: "",
				truncated: false,
				durationMs: 1,
				tokens: 0,
				requests: 0,
			} as SingleResult;
		});

		const session = makeParentSession(
			Settings.isolated({ modelRoles: { default: "anthropic/opus", task: "anthropic/sonnet" } }),
		);
		session.skills = parentSkills;
		const registry = VibeSessionRegistry.global();
		await registry.spawn(session, { cli: "good", prompt: "work" });
		const options = await captured.promise;

		expect(options.skills?.map(s => s.name)).toEqual(["alpha", "secret"]);
		expect(options.skills?.filter(s => s.hide !== true).map(s => s.name)).toEqual(["alpha"]);
		for (const [i, s] of options.skills!.entries()) expect(s).not.toBe(parentSkills[i]);
		expect(options.autoloadSkills).toEqual([]);
	});

	it("restricts the first spawn to the worker agent's account pool, as revival does", async () => {
		// Without it a worker runs unrestricted until it is parked and revived.
		const options = await spawnAndCaptureOptions(
			"good",
			Settings.isolated({
				modelRoles: { default: "anthropic/opus", task: "anthropic/sonnet" },
				"task.agentAccountPools": {
					task: { anthropic: ["email:a@example.com|org:org-a"] },
					sonic: { anthropic: [] },
				},
			}),
		);

		expect(options.oauthAccountPools).toEqual({ anthropic: ["email:a@example.com|org:org-a"] });
	});

	it.each([
		["../My Worker!", "MyWorker"],
		["!!!", "GeneratedWorker"],
	])("sanitizes a custom worker name (%s), falling back when empty", async (name, id) => {
		vi.spyOn(nameGenerator, "generateTaskName").mockReturnValue("GeneratedWorker");
		expect((await spawnAndCaptureOptions("good", Settings.isolated(), name)).id).toBe(id);
	});
});
