const schools = [
  { domain: 'ajou.ac.kr', name: '아주대' },
  { domain: 'kyonggi.ac.kr', name: '경기대' },
] as const;

export const schoolEmailGuide = schools
  .map((s) => `${s.name}(@${s.domain})`)
  .join(' 또는 ');

export function schoolForDomain(domain: string | null) {
  return schools.find((s) => s.domain === domain?.toLowerCase());
}

export function schoolForEmail(email: string | null) {
  const match = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]+)@([a-z0-9.-]+)$/i.exec(
    email?.trim() ?? '',
  );
  return match ? schoolForDomain(match[2]) : undefined;
}
