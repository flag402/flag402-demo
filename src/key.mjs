/**
 * Load a private key from an env var or a user-supplied file.
 * Never prints, logs, or returns the key in error messages.
 * This module is unused by --inspect, --dry-run, and --mocked.
 *
 * Conventional local filename: flag402-private-key (gitignored).
 * A key file must be a regular file, must not be a symlink, and must not
 * be group- or world-readable (mode & 0o077 === 0).
 *
 * On Windows (win32), POSIX mode bits are unreliable. Key files are not
 * used there; set FLAG402_PRIVATE_KEY or EVM_PRIVATE_KEY instead.
 */
import { closeSync, constants, fstatSync, openSync, readFileSync } from "node:fs";
import { platform as defaultPlatform } from "node:os";
import { KEY_ENV_VARS } from "./constants.mjs";

export const DOCUMENTED_KEY_FILENAME = "flag402-private-key";

function readEnvKey(envVar) {
  const names = envVar ? [envVar] : KEY_ENV_VARS;
  for (const name of names) {
    if (process.env[name]) {
      return String(process.env[name]).trim();
    }
  }
  return undefined;
}

function openFlags() {
  let flags = constants.O_RDONLY;
  if (typeof constants.O_NOFOLLOW === "number") {
    flags |= constants.O_NOFOLLOW;
  }
  return flags;
}

function readKeyFile(keyFile) {
  let fd;
  try {
    fd = openSync(keyFile, openFlags());
  } catch (e) {
    if (e && (e.code === "ELOOP" || e.code === "EMLINK")) {
      throw new Error("ABORT: key file must be a regular file; refusing a symlink");
    }
    if (e && e.code === "EISDIR") {
      throw new Error("ABORT: key file must be a regular file");
    }
    throw new Error("ABORT: could not read the key file");
  }
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) {
      throw new Error("ABORT: key file must be a regular file");
    }
    if ((st.mode & 0o077) !== 0) {
      throw new Error("ABORT: key file is group- or world-readable; refuse to load it");
    }
    return readFileSync(fd, "utf8").trim();
  } finally {
    try {
      closeSync(fd);
    } catch {
      // ignore close errors
    }
  }
}

/**
 * @param {object} [opts]
 * @param {string} [opts.keyFile]
 * @param {string} [opts.envVar]
 * @param {string} [opts.platform] injectable platform string (default: os.platform())
 */
export function loadPrivateKey({ keyFile, envVar, platform = defaultPlatform() } = {}) {
  let raw;
  if (platform === "win32") {
    if (keyFile) {
      throw new Error(
        "ABORT: on Windows, key files are not used because POSIX permission bits are unreliable; set FLAG402_PRIVATE_KEY or EVM_PRIVATE_KEY instead",
      );
    }
    raw = readEnvKey(envVar);
  } else if (keyFile) {
    raw = readKeyFile(keyFile);
  } else {
    raw = readEnvKey(envVar);
  }
  if (!raw) {
    throw new Error(
      "ABORT: no private key. Set FLAG402_PRIVATE_KEY or EVM_PRIVATE_KEY, or pass --key-file. " +
        "The conventional local filename is flag402-private-key. " +
        "On Windows, use an environment variable only. " +
        "Inspect and dry-run modes do not need a key.",
    );
  }
  if (!/^0x[0-9a-fA-F]{64}$/.test(raw)) {
    throw new Error("ABORT: unexpected key format");
  }
  return raw;
}
