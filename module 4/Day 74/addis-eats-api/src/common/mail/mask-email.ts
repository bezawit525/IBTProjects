export function maskEmail(email: string): string {
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = email.slice(0, atIndex);
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}***[redacted]`;
}
