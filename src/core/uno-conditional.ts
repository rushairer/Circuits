/** One fixed loop branch, with no nested statements or branch-dependent timing. */
export interface UnoInputBranchSyntax {
 input:string;expectedHigh:boolean;thenPin:string;thenHigh:boolean;
 elsePin:string;elseHigh:boolean;delay:string;
}
export function parseUnoInputBranch(body:string):UnoInputBranchSyntax|null {
 const match=/^\s*if\s*\(\s*digitalRead\s*\(\s*([A-Za-z_]\w*|\d{1,2})\s*\)\s*==\s*(HIGH|LOW)\s*\)\s*\{\s*digitalWrite\s*\(\s*([A-Za-z_]\w*|\d{1,2})\s*,\s*(HIGH|LOW)\s*\)\s*;\s*\}\s*else\s*\{\s*digitalWrite\s*\(\s*([A-Za-z_]\w*|\d{1,2})\s*,\s*(HIGH|LOW)\s*\)\s*;\s*\}\s*delay\s*\(\s*(\d{1,5})\s*\)\s*;\s*$/.exec(body);
 if(!match)return null;
 return {input:match[1],expectedHigh:match[2]==='HIGH',thenPin:match[3],thenHigh:match[4]==='HIGH',
  elsePin:match[5],elseHigh:match[6]==='HIGH',delay:match[7]};
}
/** Only collapse to a fixed timeline when BOTH possible prior output states
 * produce the same reliable input. This excludes feedback and unknown levels. */
export function stableUnoInput(read:(outputHigh:boolean)=>'HIGH'|'LOW'|null):boolean|null {
 const low=read(false),high=read(true);
 return low!==null&&low===high?low==='HIGH':null;
}
