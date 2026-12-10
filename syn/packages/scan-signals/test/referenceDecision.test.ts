import { describe,expect,it } from 'vitest';
import { referenceDecision, type ReferenceDecisionInput, type RegulatoryProof } from '../src';
const base:ReferenceDecisionInput={match:'approved',referenceId:'TEST-reference',gtin14:'00785364130296',referenceReady:true,regulatoryReviewComplete:true};
const proof:RegulatoryProof={id:'TEST-notice',authority:'TEST regulator',sourceUrl:'https://regulator.test/notice',referenceId:'TEST-reference',scope:'all_batches',confirmed:true,active:true};
describe('reference traffic policy and independent evidence scopes',()=>{
 it('green requires an approved prepared reference and completed applicable review',()=>{
  const r=referenceDecision(base);expect(r.color).toBe('green');expect(r.identityMatched).toBe(true);expect(r.authenticityConfirmed).toBe(false);
 });
 it('a missing user photograph is not a prerequisite to green',()=>expect(referenceDecision({...base,observedLot:undefined}).color).toBe('green'));
 it.each(['ambiguous','not_found','unreadable','unavailable'] as const)('gray for %s, never a harm conclusion',match=>{
  expect(referenceDecision({...base,match}).color).toBe('gray');expect(referenceDecision({...base,match}).identityMatched).toBe(false);
 });
 it('candidate remains yellow, never silently approved',()=>{const r=referenceDecision({...base,match:'candidate'});expect(r.color).toBe('yellow');expect(r.identityMatched).toBe(false);});
 it('incomplete reference remains identified and yellow',()=>{const r=referenceDecision({...base,referenceReady:false});expect(r.color).toBe('yellow');expect(r.identityMatched).toBe(true);});
 it('incomplete regulation review is yellow rather than gray',()=>expect(referenceDecision({...base,regulatoryReviewComplete:false}).color).toBe('yellow'));
 it.each(['comparison_difference','market_or_edition','pack_observation','batch_unresolved','unverified_alert'] as const)('yellow for %s without declaring a counterfeit',note=>expect(referenceDecision({...base,notes:[note]}).color).toBe('yellow'));
 it('a scoped published regulatory notice takes precedence over green',()=>expect(referenceDecision({...base,proofs:[proof]}).color).toBe('red'));
 it('a scoped published notice also takes precedence over yellow notes',()=>expect(referenceDecision({...base,notes:['market_or_edition'],proofs:[proof]}).color).toBe('red'));
 it('a notice for another product cannot turn the matched product red',()=>expect(referenceDecision({...base,proofs:[{...proof,referenceId:'TEST-other'}]}).color).toBe('green'));
 it('inactive or withdrawn notice does not trigger red',()=>expect(referenceDecision({...base,proofs:[{...proof,active:false}]}).color).toBe('green'));
 it('specific-batch notice does not apply to a different confirmed batch',()=>expect(referenceDecision({...base,observedLot:'OTHER',lotConfirmed:true,proofs:[{...proof,scope:'specific_batch',lot:'A1'}]}).color).toBe('green'));
 it('missing batch produces yellow and preserves the unresolved scope',()=>{const r=referenceDecision({...base,proofs:[{...proof,scope:'specific_batch',lot:'A1'}]});expect(r.color).toBe('yellow');expect(r.notes).toContain('batch_unresolved');});
 it('matching confirmed batch produces red',()=>expect(referenceDecision({...base,observedLot:'a 1',lotConfirmed:true,proofs:[{...proof,scope:'specific_batch',lot:'A1'}]}).color).toBe('red'));
 it('unconfirmed OCR batch cannot trigger red',()=>expect(referenceDecision({...base,observedLot:'A1',lotConfirmed:false,proofs:[{...proof,scope:'specific_batch',lot:'A1'}]}).color).toBe('yellow'));
 it('a list difference alone cannot trigger red',()=>expect(referenceDecision({...base,notes:['comparison_difference']}).applicableProofs).toEqual([]));
 it.each(['http://regulator.test','javascript:alert(1)',''])('requires a direct HTTPS source: %s',sourceUrl=>expect(referenceDecision({...base,proofs:[{...proof,sourceUrl}]}).color).toBe('yellow'));
 it('requires authority and confirmed evidence',()=>{
  expect(referenceDecision({...base,proofs:[{...proof,authority:''}]}).color).toBe('yellow');
  expect(referenceDecision({...base,proofs:[{...proof,confirmed:false}]}).color).toBe('yellow');
 });
 it('known-GTIN regulatory notice can warn even when the identity catalogue lacks the product',()=>expect(referenceDecision({...base,match:'not_found',referenceId:undefined,proofs:[{...proof,referenceId:undefined,gtin14:base.gtin14}]}).color).toBe('red'));
 it('invalid GTIN text cannot create a regulatory match',()=>expect(referenceDecision({...base,match:'unreadable',referenceId:undefined,gtin14:'INVALID',proofs:[{...proof,referenceId:undefined,gtin14:'INVALID'}]}).color).toBe('gray'));
 it('reference rule findings are scoped to the identified reference',()=>expect(referenceDecision({...base,proofs:[{...proof,scope:'reference',detail:'TEST Annex entry'}]}).color).toBe('red'));
 it('deduplicates warnings without dropping the matching identity',()=>{
  const r=referenceDecision({...base,notes:['market_or_edition','market_or_edition']});expect(r.notes).toEqual(['market_or_edition']);expect(r.identityMatched).toBe(true);
 });
});
