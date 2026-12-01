import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { generatePrivateKey } from "viem/accounts";
import { DOCUMENTED_KEY_FILENAME, loadPrivateKey } from "../src/key.mjs";

function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "flag402-key-test-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function withTempKeyFile(mode, fn) {
  return withTempDir((dir) => {
    const path = join(dir, "keyfile");
    const key = generatePrivateKey();
    writeFileSync(path, key + "\n", { mode });
    chmodSync(path, mode);
    return fn(path, key, dir);
  });
}

describe("key file permissions and documented filename", () => {
  it("documents flag402-private-key as the conventional filename and gitignores it", () => {
    assert.equal(DOCUMENTED_KEY_FILENAME, "flag402-private-key");
    const gitignore = readFileSync(new URL("../.gitignore", import.meta.url), "utf8");
    const names = gitignore.split(/\r?\n/);
    assert.ok(
      names.includes("flag402-private-key"),
      "gitignore must list the exact documented key filename",
    );
    assert.ok(names.includes("DEMO-RESULT.md"), "gitignore must list DEMO-RESULT.md");
  });

  it("loads a mode 600 key file and does not print the key", () => {
    withTempKeyFile(0o600, (path, key) => {
      const loaded = loadPrivateKey({ keyFile: path });
      assert.equal(loaded.length, 66);
      assert.ok(loaded === key, "loaded key should match file contents");
    });
  });

  it("refuses a group-readable key file (0640) before using it", () => {
    withTempKeyFile(0o640, (path) => {
      assert.throws(
        () => loadPrivateKey({ keyFile: path }),
        (err) =>
          err instanceof Error &&
          err.message === "ABORT: key file is group- or world-readable; refuse to load it",
      );
    });
  });

  it("refuses a world-readable key file (0644)", () => {
    withTempKeyFile(0o644, (path) => {
      assert.throws(
        () => loadPrivateKey({ keyFile: path }),
        /group- or world-readable/,
      );
    });
  });

  it("refuses a world-readable key file (0604)", () => {
    withTempKeyFile(0o604, (path) => {
      assert.throws(
        () => loadPrivateKey({ keyFile: path }),
        /group- or world-readable/,
      );
    });
  });

  it("refuses a symlink even when the target is a mode 600 regular file", () => {
    withTempKeyFile(0o600, (path, _key, dir) => {
      const link = join(dir, "key-link");
      symlinkSync(path, link);
      assert.throws(
        () => loadPrivateKey({ keyFile: link }),
        (err) =>
          err instanceof Error &&
          /regular file|symlink/.test(err.message),
      );
    });
  });

  it("refuses a non-regular file (directory)", () => {
    withTempDir((dir) => {
      const sub = join(dir, "not-a-file");
      mkdirSync(sub);
      assert.throws(
        () => loadPrivateKey({ keyFile: sub }),
        (err) =>
          err instanceof Error &&
          err.message === "ABORT: key file must be a regular file",
      );
    });
  });
});

describe("win32 key loading (injectable platform)", () => {
  it("refuses a key file on win32 and requires an environment variable", () => {
    withTempKeyFile(0o600, (path) => {
      assert.throws(
        () => loadPrivateKey({ keyFile: path, platform: "win32" }),
        (err) =>
          err instanceof Error &&
          /on Windows.*POSIX permission bits are unreliable/.test(err.message) &&
          /FLAG402_PRIVATE_KEY or EVM_PRIVATE_KEY/.test(err.message),
      );
    });
  });

  it("loads a key from an env var on win32 and does not print it", () => {
    const key = generatePrivateKey();
    const envVar = "FLAG402_TEST_PRIVATE_KEY";
    try {
      process.env[envVar] = key;
      const loaded = loadPrivateKey({ platform: "win32", envVar });
      assert.equal(loaded.length, 66);
      assert.ok(loaded === key, "loaded key should match the env var");
    } finally {
      delete process.env[envVar];
    }
  });

  it("fails clearly on win32 when no env var is set", () => {
    const envVar = "FLAG402_TEST_PRIVATE_KEY_MISSING";
    delete process.env[envVar];
    assert.throws(
      () => loadPrivateKey({ platform: "win32", envVar }),
      /no private key.*On Windows, use an environment variable only/s,
    );
  });
});
