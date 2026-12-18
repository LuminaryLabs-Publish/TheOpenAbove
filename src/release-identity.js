import {
  CORE_REGISTRY_SHA256,
  NEXUS_ENGINE_VERSION
} from "nexusengine";

export const NEXUS_ENGINE_CHANNEL = "commit";
export const NEXUS_ENGINE_REGISTRY_HASH = CORE_REGISTRY_SHA256;
export const NEXUS_ENGINE_RELEASE_VERSION = NEXUS_ENGINE_VERSION;

export const OPEN_ABOVE_RELEASE_IDENTITY = Object.freeze({
  engineChannel: NEXUS_ENGINE_CHANNEL,
  engineCommit: "d5ca7f190cd3216e25c0af065a1de5e1dcbbb440",
  engineVersion: NEXUS_ENGINE_RELEASE_VERSION,
  registryHash: NEXUS_ENGINE_REGISTRY_HASH
});
