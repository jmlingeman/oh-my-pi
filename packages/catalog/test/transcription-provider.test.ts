import { expect, test } from "bun:test";
import * as path from "node:path";
import { buildModel } from "@oh-my-pi/pi-catalog/build";
import type { ModelSpec } from "@oh-my-pi/pi-catalog/types";
import { compileCompatRules } from "../scripts/compat-compiler";
import { compiledSeed } from "./helpers/ucatalog2";

const RULES_DIR = path.join(import.meta.dir, "../src/compat/rules");

test.each([
	["openai", ["gpt-transcribe", "whisper-1", "gpt-4o-transcribe", "gpt-4o-mini-transcribe"]],
	[
		"openrouter",
		[
			"openai/whisper-1",
			"openai/whisper-large-v3",
			"openai/gpt-4o-transcribe",
			"microsoft/mai-transcribe-1.5",
			"microsoft/mai-transcribe-2",
			"openai/gpt-transcribe",
			"openai/whisper-large-v3-turbo",
			"nvidia/nemotron-3.5-transcribe",
			"elevenlabs/scribe-v2",
			"assemblyai/universal-3-6-pro",
			"deepgram/nova-3",
			"qwen/qwen3-asr-1.7b",
			"x-ai/grok-stt-2.0",
		],
	],
] as const)("%s transcription seeds resolve onto the STT runner", async (provider, ids) => {
	const { models } = await compiledSeed(provider, "openai-transcriptions");
	expect(models.map(model => model.id)).toEqual([...ids]);
	for (const model of models) expect(model).toMatchObject({ kind: "stt", api: "openai-transcriptions" });
});

test("openai-codex maps stt onto the Codex dictation runner and seeds codex-transcribe as that kind", async () => {
	const rules = await compileCompatRules(RULES_DIR);
	const provider = rules.providers["openai-codex"];
	expect(provider?.kindApis?.stt).toBe("openai-codex-transcriptions");
	const row = provider?.seed?.models.find(seed => seed.id === "codex-transcribe");
	if (!row) throw new Error("openai-codex has no codex-transcribe seed");
	const model = buildModel(row as ModelSpec);
	expect(model.kind).toBe("stt");
	expect(model.api).toBe("openai-codex-transcriptions");
});
