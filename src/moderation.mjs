const urgent=new Set(['underage','nonconsensual','coercion']);
const categories=new Set([...urgent,'harassment','privacy','other']);
export function classifyReport(category){
 if(!categories.has(category)) throw new TypeError('Invalid report category');
 return {category,priority:urgent.has(category)?'urgent':'standard',status:'open'};
}
export function canReview(actor){return actor?.role==='moderator' && actor?.suspended!==true && actor?.authenticated===true;}
