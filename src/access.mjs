export function verifiedAdult(record, now = Date.now()) {
 return Boolean(record && record.status === 'verified' && record.adult === true && record.revokedAt == null && typeof record.providerReference === 'string' && record.providerReference.trim() && Number.isFinite(Date.parse(record.expiresAt)) && Date.parse(record.expiresAt) > now);
}
export function validConsent(record, now = Date.now()) {
 return Boolean(record && record.status === 'granted' && record.revokedAt == null && record.scope && Number.isFinite(Date.parse(record.expiresAt)) && Date.parse(record.expiresAt) > now);
}
