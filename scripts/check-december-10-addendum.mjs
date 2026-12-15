import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createPatchModel} from '../public/patch-model.js';
import {groupPatchNotes} from '../public/patch-sections.js';
const read=n=>JSON.parse(fs.readFileSync('public/'+n+'.json','utf8'));
const model=createPatchModel(...['patch-data','patch-notes-editorial','search-aliases','patch-game-cards','patch-card-overrides'].map(read));
const groups={'unique-items':[16,31,419,420,421,422,423,424,425,426,427],'player-changes':[22],pathfinder:[16,17],ritualist:[2,3],stormweaver:[1],'martial-artist':[7],'skill-changes':[23],'occult-skill-changes':[6,7],'spirit-skill-changes':[19],'support-gem-changes':[304,305],'item-changes':[177],'bug-fixes-user-interface':[27]};
const ids=Object.entries(groups).flatMap(([s,nums])=>nums.map(n=>s+':'+String(n).padStart(3,'0')));
assert.equal(ids.length,26);
for(const id of ids)assert.equal(model.points.get(id)?.lang,'ru',id);
for(const [id,parent] of [[421,420],[422,420],[424,423],[426,425],[427,425]])assert.equal(model.points.get('unique-items:'+id).parent,'unique-items:'+parent);
for(const [old,title,id,localized] of [["Domhan's Despair","Silver Wolves Heirloom","016","Наследство Серебряных Волков"],["Iter Exilium","Echo of Kalandra","031","Эхо Каландры"]]){
 assert.equal(model.termFor(old).id,model.termFor(title).id);
 assert.equal(model.points.get("unique-items:"+id).name,localized);
}
assert.ok(model.search('Festering Wounds').some(r=>r.id==='player-changes:022'));
assert.match(model.points.get('player-changes:022').text,/20% запасённого урона/);
assert.match(model.points.get('pathfinder:016').text,/превращает все отравления.*некротические/);
assert.match(model.points.get('pathfinder:017').text,/20% больше урона.*30% больше области/);
const acidParent=model.points.get('pathfinder:016');
const acidCloud=model.points.get('pathfinder:017');
assert.equal(acidCloud.parent,acidParent.id);
assert.equal(acidParent.inlineDetails,true);
assert.equal(acidCloud.name,acidParent.name);
for(const selection of [[acidParent,acidCloud],[acidCloud]]){
  const [note,...others]=groupPatchNotes(selection,model);
  assert.equal(others.length,0);
  assert.equal(note.row.id,acidParent.id);
  assert.deepEqual(note.children.map(({row})=>row.id),[acidCloud.id]);
}
assert.equal(model.termFor('Стихийная буря').en,'Elemental Storm');
assert.ok(model.sections.some(s=>s.id==='stormweaver'&&s.title==='Ткач бурь'));
assert.ok(model.tokens(model.points.get('stormweaver:001').text,'stormweaver:001').some(token=>token.id===model.termFor('Зовущая бурю').id));
assert.ok(model.tokens(model.points.get('bug-fixes-user-interface:027').text,'bug-fixes-user-interface:027').some(token=>token.id===model.termFor('Инстинкт хищницы').id));
assert.match(model.points.get('item-changes:177').text,/200 маны/);
console.log('December 10: 26 anchored source statements; four replaced notes, grouped unique properties, names, aliases, and cards.');

const game=en=>model.termFor(en).game;
const ako=game("Ako's Answer");
assert.equal(ako.kind,"Барьерный боевой посох");
assert.equal(ako.mods.length,7);
assert.ok(ako.implicit.includes("+(12–18)% к шансу блока"));
assert.ok(ako.properties.includes("Физический урон: (102–124) — (171–208)"));
assert.ok(game("The Fallen Formation").mods.some(s=>s.includes("(2–4)%")&&s.includes("регенерируют ману")));
assert.match(game("Enduring Legacy").variants[0].mods[0],/60 духа/);
assert.ok(game("Redblade Banner").mods.some(s=>s.includes("двойной уровень угрозы")));
assert.match(game("Redblade Ferocity").description,/нельзя обновить/);
assert.ok(game("Fairgraves' Curse").implicit.some(s=>s.includes("Фантомная стрела")));
assert.ok(game("Phantasmal Arrow").variants.some(v=>v.title==="Взрыв"));
assert.match(game("Ghostflame").description,/не получает урон от поджога/);
assert.ok(game("Acidic Concoction").variants.some(v=>v.title==="Газовое облако"));
assert.ok(!game("Acidic Concoction").variants.some(v=>v.title==="Кислотный взрыв"));
assert.equal(model.points.get("occult-skill-changes:006").kind,"buff");
assert.equal(model.points.get("occult-skill-changes:007").kind,"change");
assert.equal(model.points.get("bug-fixes-user-interface:027").kind,"fix");
assert.ok(ids.every(id=>!model.points.get(id).exploitClosed));
console.log("Full item cards, linked subskills, Acidic Concoction and revised classification verified.");
