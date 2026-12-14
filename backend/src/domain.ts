export const categories = ['Electrician','Plumber','Cleaner','Driver','Cook','Babysitter','Caregiver'];
export function transition(role:string, status:string, action:string): string | undefined {
 const rules: Record<string,string> = {'worker:pending:accept':'confirmed','worker:pending:decline':'cancelled','worker:confirmed:start':'in_progress','worker:in_progress:complete':'completed','customer:pending:cancel':'cancelled','customer:confirmed:cancel':'cancelled'};
 return rules[`${role}:${status}:${action}`];
}
export function distance(a:number,b:number,c:number,d:number) { const r=Math.PI/180; const h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2; return 6371*2*Math.asin(Math.sqrt(Math.min(1,h))); }
