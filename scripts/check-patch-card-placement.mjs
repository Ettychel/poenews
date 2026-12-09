import assert from "node:assert/strict";
import {getPatchCardPlacement,getNestedPatchCardPlacement,clampPatchCardPosition} from "../public/patch-card-placement.js";

const card={width:400,height:490};
const rect=(left,top,right,bottom)=>({left,top,right,bottom});

for(const [trigger,viewport,expected] of [
  [rect(70,80,210,100),{width:1280,height:800},{left:70,top:108,maxHeight:680}],
  [rect(740,700,860,720),{width:1280,height:800},{left:740,top:202,maxHeight:680}],
  [rect(70,390,215,410),{width:1280,height:800},{left:223,top:298,maxHeight:776}],
  [rect(1030,390,1180,410),{width:1280,height:800},{left:622,top:298,maxHeight:776}],
  [rect(120,390,305,410),{width:450,height:800},{left:38,top:418,maxHeight:370}],
  [rect(120,405,305,425),{width:450,height:800},{left:38,top:12,maxHeight:385}],
]){
  const placed=getPatchCardPlacement(trigger,card,viewport);
  assert.deepEqual(placed,expected);
  assert.ok(placed.left>=12&&placed.left+card.width<=viewport.width-12);
  const bottom=placed.top+Math.min(card.height,placed.maxHeight);
  assert.ok(placed.top>=12&&bottom<=viewport.height-12);
  assert.ok(bottom<trigger.top||placed.top>trigger.bottom||
    placed.left>trigger.right||placed.left+card.width<trigger.left);
}
console.log("Card placement keeps anchors clear below, above, beside, and when scrolling is needed.");

const desktop={width:1280,height:800};
const pane={width:392,height:300};
assert.deepEqual(clampPatchCardPosition({left:-50,top:900},pane,desktop),{left:12,top:488,maxHeight:776});
const parent={left:300,right:692,top:100,bottom:390};
assert.equal(getNestedPatchCardPlacement({left:310,right:420,top:220,bottom:240},pane,desktop,parent).left,700);
const mobile={width:390,height:820};
const mobileParent={left:12,right:378,top:12,bottom:405};
const mobileChild=getNestedPatchCardPlacement({left:20,right:200,top:120,bottom:140},{width:366,height:380},mobile,mobileParent);
assert.equal(mobileChild.top,413);
assert.equal(mobileChild.maxHeight,395);
