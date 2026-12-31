export const MAX_DOMAINS = 5;
export const MAX_DOMAIN_LENGTH = 63; // NIC Chile: label length in ACE, excluding .cl.

const ALLOWED_CHARS = /^[a-z0-9.\-áéíóúñ]+$/;

export const hasValidDomainLength = (part: string): boolean => {
  const label = part.replace(/\.cl$/i, '');
  if (label.length > MAX_DOMAIN_LENGTH) return false;
  if (!/[^\x00-\x7f]/.test(label)) return true;

  // The URL parser performs IDN-to-ASCII conversion in both browser and Node.
  try {
    const ace = new URL(`https://${label}.cl`).hostname.slice(0, -3);
    return ace.length <= MAX_DOMAIN_LENGTH;
  } catch {
    return false;
  }
};

export const isValidDomainPart = (part: string): boolean =>
  ALLOWED_CHARS.test(part) && hasValidDomainLength(part);

export const validateDomains = (input: string): string[] | null => {
  const parts = input.split(',').map(d => d.trim().toLowerCase());

  if (parts.length > MAX_DOMAINS) {
    return null;
  }

  for (const part of parts) {
    if (!part) continue;

    if (!isValidDomainPart(part)) {
      return null;
    }

    const hasTld = part.includes('.');
    const tld = hasTld ? part.split('.').pop() : null;

    if (tld && tld !== 'cl') {
      return null;
    }
  }

  return parts.filter(d => d.length > 0);
};
