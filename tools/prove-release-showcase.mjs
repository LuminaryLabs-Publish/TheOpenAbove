import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { createEngine } from "nexusengine";
import {
  createBuildDomain,
  createBuildMcpProvider
} from "nexusengine/domains/build";
import { createMcpDomain } from "nexusengine/domains/mcp";

import { NEXUS_ENGINE_CHANNEL, NEXUS_ENGINE_REGISTRY_HASH, OPEN_ABOVE_RELEASE_IDENTITY } from "../src/release-identity.js";

const lockfile = JSON.parse(await readFile(new URL("../package-lock.json", import.meta.url), "utf8"));
const resolvedEngineSource = lockfile.packages?.["node_modules/nexusengine"]?.resolved ?? "";
const NEXUS_ENGINE_COMMIT = resolvedEngineSource.match(/#([a-f0-9]{40})$/i)?.[1] ?? null;
assert.equal(NEXUS_ENGINE_COMMIT, OPEN_ABOVE_RELEASE_IDENTITY.engineCommit, "NexusEngine lockfile must match the release pin");
assert.equal(OPEN_ABOVE_RELEASE_IDENTITY.engineVersion, "0.0.5");

const project = path.resolve(".");
const stateRoot = await mkdtemp(path.join(tmpdir(), "open-above-nexus-state-"));
const outputRoot = await mkdtemp(path.join(tmpdir(), "open-above-nexus-output-"));
const build = createBuildDomain({ stateRoot });
const provider = createBuildMcpProvider({ build });
let controlEngine = createEngine({ kits: createMcpDomain({ providers: [provider] }) });

const inspection = await controlEngine.n.mcp.callTool("build_inspect", { project });
assert.equal(inspection.structuredContent.irValidation.ok, true);

const planned = await controlEngine.n.mcp.callTool("build_plan", {
  project,
  profile: "native-preferred",
  targets: ["web-static", "web-live"]
});
const plan = planned.structuredContent;
assert.equal(plan.registryHash, NEXUS_ENGINE_REGISTRY_HASH);
assert.deepEqual(plan.request.targets, ["web-live", "web-static"]);
for (const target of plan.targets) assert.equal(target.analysis.entry, "src/main.js");

const authorize = async ({ tool, arguments: args }) => (
  tool.name === "build_apply"
  && args.planId === plan.id
  && args.approvePlan === plan.id
);
const first = await controlEngine.n.mcp.callTool("build_apply", {
  planId: plan.id,
  approvePlan: plan.id,
  out: outputRoot
}, { authorize });
if (first.structuredContent.status !== "succeeded") {
  console.error(JSON.stringify(first.structuredContent, null, 2));
}
assert.equal(first.structuredContent.status, "succeeded");
assert.equal(first.structuredContent.noOp, false);

const repeated = await controlEngine.n.mcp.callTool("build_apply", {
  planId: plan.id,
  approvePlan: plan.id,
  out: outputRoot
}, { authorize });
assert.equal(repeated.structuredContent.status, "succeeded");
assert.equal(repeated.structuredContent.noOp, true);
assert.equal(repeated.structuredContent.sequence, first.structuredContent.sequence);

controlEngine = null;
const restartedBuild = createBuildDomain({ stateRoot });
const restored = await restartedBuild.getReceipt(plan.id);
assert.equal(restored.planId, plan.id);
assert.equal(restored.sequence, first.structuredContent.sequence);

console.log(JSON.stringify({
  status: "passed",
  engineChannel: NEXUS_ENGINE_CHANNEL,
  engineCommit: NEXUS_ENGINE_COMMIT,
  registryHash: NEXUS_ENGINE_REGISTRY_HASH,
  webPlanId: plan.id,
  firstSequence: first.structuredContent.sequence,
  repeatedNoOp: repeated.structuredContent.noOp,
  restartReceiptRestored: true,
  stateRoot,
  outputRoot,
  webTargets: plan.targets.map(({ id, status, analysis }) => ({ id, status, entry: analysis.entry }))
}, null, 2));
