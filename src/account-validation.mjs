export function registrationFields(input){
 if(!input||typeof input!=='object')throw new TypeError('Invalid registration');
 const email=typeof input.email==='string'?input.email.trim().toLowerCase():'';
 const username=typeof input.username==='string'?input.username.trim().toLowerCase():'';
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new TypeError('Invalid email');
 if(!/^[a-z0-9_]{3,30}$/.test(username))throw new TypeError('Invalid username');
 if(typeof input.password!=='string'||input.password.length<12||Buffer.byteLength(input.password)>1024)throw new TypeError('Invalid password');
 return {email,username,password:input.password};
}
export function profileFields(input){
 if(!input||typeof input.displayName!=='string'||typeof input.bio!=='string')throw new TypeError('Invalid profile');
 const displayName=input.displayName.trim(),bio=input.bio.trim();
 if(!displayName||displayName.length>80||bio.length>500)throw new TypeError('Invalid profile length');
 return {displayName,bio};
}
