import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getAmiuiHomeDir } from "../sidecar/store.js";
import { writeFileAtomic } from "../cli/sys.js";

export interface AmiuiConfig {
  colophon: boolean;
}

export const DEFAULT_CONFIG: AmiuiConfig = {
  colophon: true,
};

export interface ConfigKeyMeta {
  key: keyof AmiuiConfig;
  type: "bool";
  defaultValue: boolean;
  description: string;
}

export const CONFIG_SCHEMA: Record<keyof AmiuiConfig, ConfigKeyMeta> = {
  colophon: {
    key: "colophon",
    type: "bool",
    defaultValue: true,
    description:
      'Show the "Powered by Answer Me With Intelligent UI · ★ GitHub" credit next to the topbar title',
  },
};

export function getConfigFilePath(homeDir?: string): string {
  return join(getAmiuiHomeDir(homeDir), "config.json");
}

export function loadConfig(homeDir?: string): AmiuiConfig {
  const filePath = getConfigFilePath(homeDir);
  if (!existsSync(filePath)) {
    return { ...DEFAULT_CONFIG };
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8")) as Partial<AmiuiConfig>;
    return {
      colophon:
        typeof parsed.colophon === "boolean" ? parsed.colophon : DEFAULT_CONFIG.colophon,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config: AmiuiConfig, homeDir?: string): void {
  const filePath = getConfigFilePath(homeDir);
  writeFileAtomic(filePath, `${JSON.stringify(config, null, 2)}\n`);
}

export function parseBoolValue(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  if (["on", "true", "1", "yes"].includes(normalized)) return true;
  if (["off", "false", "0", "no"].includes(normalized)) return false;
  throw new Error(`Invalid boolean value "${raw}". Expected: on | off | true | false.`);
}

export function setConfigValue(
  key: string,
  rawValue: string,
  homeDir?: string,
): AmiuiConfig {
  if (!(key in CONFIG_SCHEMA)) {
    const valid = Object.keys(CONFIG_SCHEMA).join(", ");
    throw new Error(`Unknown config key "${key}". Supported keys: ${valid}`);
  }
  const current = loadConfig(homeDir);
  if (key === "colophon") {
    current.colophon = parseBoolValue(rawValue);
  }
  saveConfig(current, homeDir);
  return current;
}
