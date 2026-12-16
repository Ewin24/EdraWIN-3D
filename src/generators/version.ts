/**
 * Generator output version. A new version MUST be added as a new branch in each
 * generator; never change what version 1 produces, so old URLs keep their scene.
 */
export const GENERATOR_VERSION = 1;

export function assertVersion(version: number): void {
  if (version !== GENERATOR_VERSION) throw new Error(`Unsupported generator version: ${version}`);
}
