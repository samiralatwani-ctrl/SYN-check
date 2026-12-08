import {describe,it,expect,vi} from 'vitest';
import {browserScan,browserFormats,releaseTracks} from '../src/scan/browserBarcode';
describe('browser barcode adapter',()=>{
  it.each([['ean_13','ean13'],['ean_8','ean8'],['upc_a','upc_a'],['upc_e','upc_e'],['qr_code','qr'],['data_matrix','datamatrix']])('maps %s without changing payload',(f,t)=>{
    expect(browserScan(f,'00123456')).toEqual({type:t,data:'00123456'});
  });
  it.each(['unknown','__proto__','constructor','code_128'])('rejects unsupported %s',f=>expect(browserScan(f,'123')).toBeNull());
  it('rejects empty values',()=>expect(browserScan('ean_13',' ')).toBeNull());
  it('preserves GS1 separator',()=>expect(browserScan('data_matrix','01abc\x1d21xyz')?.data).toBe('01abc\x1d21xyz'));
  it('lists supported formats',()=>expect(browserFormats).toHaveLength(6));
  it('stops all tracks',()=>{const a=vi.fn(),b=vi.fn();releaseTracks({getTracks:()=>[{stop:a},{stop:b}]});expect(a).toHaveBeenCalledOnce();expect(b).toHaveBeenCalledOnce();});
  it('accepts null stream',()=>expect(()=>releaseTracks(null)).not.toThrow());
});
