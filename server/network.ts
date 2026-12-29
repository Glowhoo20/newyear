import os from 'node:os';

const VIRTUAL_ADAPTER_REGEX = /vEthernet|WSL|Docker|VMware|VirtualBox|Hyper-V|Loopback|Teredo|isatap/i;

function isPrivateIpv4(ip: string): number {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return 99;
  }
  const [a, b] = parts;
  if (a === 192 && b === 168) return 1;
  if (a === 10) return 2;
  if (a === 172 && b >= 16 && b <= 31) return 3;
  return 4;
}

function isFilteredIpv4(ip: string): boolean {
  return ip.startsWith('127.') || ip.startsWith('169.254.') || ip === '0.0.0.0';
}

export function getLanIps(): string[] {
  const interfaces = os.networkInterfaces();
  const candidates: Array<{ ip: string; rank: number; isVirtual: boolean }> = [];
  const seen = new Set<string>();

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const isVirtual = VIRTUAL_ADAPTER_REGEX.test(name);

    for (const addr of addrs) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      if (isFilteredIpv4(addr.address)) continue;
      if (seen.has(addr.address)) continue;

      seen.add(addr.address);
      candidates.push({
        ip: addr.address,
        rank: isPrivateIpv4(addr.address),
        isVirtual,
      });
    }
  }

  candidates.sort((a, b) => {
    if (a.isVirtual !== b.isVirtual) return a.isVirtual ? 1 : -1;
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.ip.localeCompare(b.ip);
  });

  return candidates.map((c) => c.ip);
}
