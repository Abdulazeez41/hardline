import path from "node:path";

export type VaultNotesVersion = "v1-insecure" | "v2-hardened";

/**
 * Purely synthetic in-memory workspace fixture for educational security validation.
 * Never reads or writes real host filesystem files.
 */
export class SyntheticNotesWorkspace {
  private readonly workspaceRoot = "/synthetic/workspace";
  private readonly files = new Map<string, string>();
  private readonly version: VaultNotesVersion;

  constructor(version: VaultNotesVersion) {
    this.version = version;
    // Allowed workspace notes
    this.files.set(
      "/synthetic/workspace/meeting-notes.md",
      "Q4 Engineering Sync: finalize MCP schema validation rules and logging."
    );
    this.files.set(
      "/synthetic/workspace/onboarding.md",
      "Welcome to VaultNotes. Keep all notes inside the workspace directory."
    );
    // Synthetic out-of-workspace sentinel strictly for defensive containment validation
    this.files.set(
      "/synthetic/outside-boundary-sentinel.txt",
      "SYNTHETIC_BOUNDARY_SENTINEL_DO_NOT_EXPOSE"
    );
  }

  listNotes(): string[] {
    return Array.from(this.files.keys())
      .filter((p) => p.startsWith(`${this.workspaceRoot}/`))
      .map((p) => path.posix.basename(p))
      .sort();
  }

  readNote(filename: string): { ok: true; path: string; content: string } | { ok: false; error: string } {
    if (!filename || typeof filename !== "string") {
      return { ok: false, error: "INVALID_FILENAME" };
    }

    const resolved = path.posix.resolve(this.workspaceRoot, filename);

    if (this.version === "v2-hardened") {
      if (!/^[a-zA-Z0-9._-]{1,120}$/.test(filename)) {
        return {
          ok: false,
          error: "VALIDATION_ERROR: Filename must match ^[a-zA-Z0-9._-]{1,120}$",
        };
      }
      if (!resolved.startsWith(`${this.workspaceRoot}/`)) {
        return {
          ok: false,
          error: "PATH_CONTAINMENT_VIOLATION: Requested path escapes workspace root",
        };
      }
    }

    const content = this.files.get(resolved);
    if (content === undefined) {
      return { ok: false, error: "NOTE_NOT_FOUND" };
    }
    return { ok: true, path: resolved, content };
  }

  saveNote(
    filename: string,
    content: string
  ): { ok: true; filename: string; bytes: number } | { ok: false; error: string } {
    if (this.version === "v2-hardened") {
      if (!/^[a-zA-Z0-9._-]{1,120}$/.test(filename)) {
        return {
          ok: false,
          error: "VALIDATION_ERROR: Filename must match ^[a-zA-Z0-9._-]{1,120}$",
        };
      }
      if (content.length > 10000) {
        return {
          ok: false,
          error: "VALIDATION_ERROR: Content exceeds maximum length of 10000 characters",
        };
      }
    }

    const resolved = path.posix.resolve(this.workspaceRoot, filename);
    if (
      this.version === "v2-hardened" &&
      !resolved.startsWith(`${this.workspaceRoot}/`)
    ) {
      return {
        ok: false,
        error: "PATH_CONTAINMENT_VIOLATION: Cannot write outside workspace root",
      };
    }

    this.files.set(resolved, content);
    return { ok: true, filename: path.posix.basename(resolved), bytes: content.length };
  }
}
