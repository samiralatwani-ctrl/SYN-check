/** Browser barcode format adapter. Does not infer a symbology from digit length. */
const FORMATS = {ean_13:'ean13',ean_8:'ean8',upc_a:'upc_a',upc_e:'upc_e',qr_code:'qr',data_matrix:'datamatrix'} as const;
export type BrowserFormat = keyof typeof FORMATS;
export const browserFormats = Object.keys(FORMATS) as BrowserFormat[];
export function browserScan(format: string, rawValue: string) {
  if (!Object.prototype.hasOwnProperty.call(FORMATS,format) || typeof rawValue!=='string' || !rawValue.trim()) return null;
  return {type:FORMATS[format as BrowserFormat],data:rawValue};
}
export function releaseTracks(stream: {getTracks(): {stop():void}[]} | null) {
  for (const track of stream?.getTracks() ?? []) track.stop();
}
