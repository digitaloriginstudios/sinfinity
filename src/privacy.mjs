export function privacyPreferences(input={}) {
 return {discoverable:input.discoverable===true,allowContact:input.allowContact===true};
}
export function mayContact({blocked,recipient,verified}) {
 return verified===true && blocked===false && recipient?.allowContact===true;
}
