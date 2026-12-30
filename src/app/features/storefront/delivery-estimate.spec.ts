import {deliveryEstimate} from './delivery-estimate';
describe('delivery estimate',()=>{
 it('formats the date-only Cairo estimate in both languages',()=>{
  expect(deliveryEstimate('2027-01-03','en')).toContain('January');
  expect(deliveryEstimate('2027-01-03','ar')).toContain('يناير');
 });
 it('never displays an invented or malformed estimate',()=>{
  for(const date of [null,undefined,'','2027-02-30','2027-01-03T00:00:00Z','invalid'])expect(deliveryEstimate(date,'en')).toBeNull();
 });
});
