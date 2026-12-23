import { mkdirSync, realpathSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { basename, dirname, join, relative, resolve, sep } from "node:path";

/** Runs live outside the project, so nothing here can be committed by accident. */
export function runsRoot() {
  const root = join(realpathSync(tmpdir()), `heldout-${userInfo().uid}`);
  mkdirSync(root, { recursive: true, mode: 0o700 });
  return root;
}

/** Follows symlinks for as much of the path as exists. */
export function realPath(path) {
  const full = resolve(path);
  try {
    return realpathSync(full);
  } catch {
    const parent = dirname(full);
    return parent === full ? full : join(realPath(parent), basename(full));
  }
}

export function isInside(parent, child) {
  const rest = relative(parent, child);
  return rest === "" || (rest !== ".." && !rest.startsWith(`..${sep}`) && resolve(rest) !== rest);
}
