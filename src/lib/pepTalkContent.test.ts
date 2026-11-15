import {describe,it,expect} from "vitest";
import {isActiveCosmiqPepTalk} from "./pepTalkContent";
describe("Cosmiq pep-talk content boundary",()=>{
  it("accepts only explicit active Cosmiq records",()=>{
    expect(isActiveCosmiqPepTalk({product_mode:"cosmiq",content_status:"active"})).toBe(true);
    for(const record of [null,{}, {product_mode:"other-product",content_status:"active"},{product_mode:"cosmiq",content_status:"quarantined"},{product_mode:"cosmiq"}]) expect(isActiveCosmiqPepTalk(record)).toBe(false);
  });
});
