import {adultFixture} from './adult-fixture.mjs';
import {dummyBundle} from '../english-test-core.mjs';
export function contractFixture(child='seojun',run='00000000-0000-0000-0000-000000000000'){
 const b=child==='youngsun'?adultFixture(run):dummyBundle(run,child);
 b.output_contract='family-gpt-v1';return b;
}
// Validator-only copy; never transmitted to an operational endpoint.
export function validatorCopy(b){const c=structuredClone(b);delete c.is_example;delete c.test_only;c.records.forEach(r=>delete r.is_example);return c;}
