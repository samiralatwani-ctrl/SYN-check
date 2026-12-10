import { parseIngredientList, previewProductAssessment } from '@syn/inci';
import { publishedReference } from './publishedComparison';
import type { CosmeticScreenContext } from './cosmeticAssessment';

/** Review declared reference-list ingredients without claiming the scanned pack contains them. */
export function assessPublishedReference(ref: string, identityConfirmed: boolean, context: CosmeticScreenContext) {
  const source=publishedReference(ref);
  const names=source?parseIngredientList(source.raw_text).items:[];
  const result=previewProductAssessment({identityConfirmed,ingredientsConfirmed:!!source&&names.length>0,
    ingredients:names.map(name=>({name,presence:'declared' as const})),...context});
  return {...result,ingredientNames:names,possibleIngredients:[],ingredientsConfirmed:!!source&&names.length>0,
    basis:'published_reference_only' as const,physicalPackFormulaConfirmed:false as const};
}
