import {parseIngredientList,previewProductAssessment,type ProductScreenInput} from '@syn/inci';
export type CosmeticScreenContext={use:ProductScreenInput['use'];area:ProductScreenInput['area']};
export function assessConfirmedCosmetic(input:{text?:string;identityConfirmed:boolean;context:CosmeticScreenContext}){
 const text=input.text?.trim()??'';
 const parsed=parseIngredientList(text);
 const stack:string[]=[];
 let balanced=true;
 for(const ch of text){if(ch==='('||ch==='[')stack.push(ch);else if(ch===')'||ch===']'){if(stack.pop()!==(ch===')'?'(':'['))balanced=false;}}
 balanced=balanced&&stack.length===0;
 const confirmed=!!text&&balanced&&parsed.items.length>0;
 const result=previewProductAssessment({identityConfirmed:input.identityConfirmed,ingredientsConfirmed:confirmed,ingredients:confirmed?parsed.items.map(name=>({name})):[],...input.context});
 return {...result,ingredientNames:confirmed?parsed.items:[],possibleIngredients:parsed.mayContain,ingredientsConfirmed:confirmed};
}
