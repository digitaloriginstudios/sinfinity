export function mustRestrict({subject,withdrawals,verification},now=Date.now()){
 return !subject || subject.suspendedAt != null || !Array.isArray(withdrawals) || withdrawals.some(w=>w.resolvedAt==null) || verification?.status!=='verified' || verification?.adult!==true || verification?.revokedAt!=null || !(Date.parse(verification?.expiresAt)>now);
}
export function reportDeadline(category,now=Date.now()){
 return new Date(now+(['underage','nonconsensual','coercion'].includes(category)?0:86400000)).toISOString();
}
