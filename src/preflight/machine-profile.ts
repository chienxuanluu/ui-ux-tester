import os from 'node:os';

export interface MachineProfile {
  platform: string;
  cpuCores: number;
  totalMemGB: number;
  freeMemGB: number;
}

export interface TestRecommendation {
  maxPages: number;
  maxGroupsPerPage: number;
  maxContexts: number;
  headless: boolean;
  reason: string;
}

function roundGB(bytes: number): number {
  return Math.round((bytes / 1024 ** 3) * 10) / 10;
}

export function machineProfile(): MachineProfile {
  return {
    platform: process.platform,
    cpuCores: os.cpus().length,
    totalMemGB: roundGB(os.totalmem()),
    freeMemGB: roundGB(os.freemem())
  };
}

/**
 * Pick a browser budget from the machine's resources. The defaults stay
 * conservative on small or memory-constrained laptops, where several Chromium
 * contexts plus a full-page screenshot can exhaust memory.
 */
export function recommendTestConfig(profile: Partial<MachineProfile> = {}): TestRecommendation {
  const machine = { ...machineProfile(), ...profile };
  // Node's os.freemem() reports free pages, which look alarmingly low on macOS
// even when the machine is fine. Size the budget from total RAM and CPU cores;
// keep free memory as display-only context.
const constrained = machine.totalMemGB < 6;
  const maxContexts = constrained ? 2 : machine.totalMemGB < 12 ? 4 : 6;
  const maxPages = maxContexts <= 2 ? 1 : maxContexts <= 4 ? 2 : 3;
  const maxGroupsPerPage = constrained || machine.cpuCores <= 2 ? 1 : 2;

  const reason = constrained
    ? `${machine.totalMemGB}GB RAM: run one page at a time.`
    : machine.totalMemGB < 12
      ? `${machine.totalMemGB}GB RAM: cap at ${maxContexts} contexts / ${maxPages} pages.`
      : `${machine.cpuCores} cores, ${machine.totalMemGB}GB RAM: default 3 pages / 2 groups / 6 contexts.`;

  return {
    maxPages,
    maxGroupsPerPage,
    maxContexts,
    headless: true,
    reason
  };
}