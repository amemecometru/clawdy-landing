import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyDraft, validateDraft, toggleSkill, validInboxAddress, skillKey } from '../src/pages/studio/workspace/agents/contracts.ts';
const skill = { slug:'research',version:'1.0',title:'Research',publisher:'owner',executable:true };
test('empty draft cannot be saved', () => assert.equal(validateDraft(emptyDraft(),[skill]).length,3));
test('valid profile and pinned executable skill', () => assert.deepEqual(validateDraft({...emptyDraft(),name:'Agent',purpose:'Research',skills:[skill]},[skill]),[]));
test('disabled or wrong version cannot be saved', () => {
 const draft={...emptyDraft(),name:'Agent',purpose:'Research',skills:[skill]};
 assert.ok(validateDraft(draft,[{...skill,executable:false}]).length);
 assert.ok(validateDraft(draft,[{...skill,version:'2'}]).length);
});
test('duplicate selection rejected', () => assert.ok(validateDraft({...emptyDraft(),name:'Agent',purpose:'Research',skills:[skill,skill]},[skill]).length));
test('toggle keeps only safe reference fields', () => {
 const refs=toggleSkill([],skill);
 assert.deepEqual(refs,[{slug:'research',version:'1.0'}]);
 assert.deepEqual(toggleSkill(refs,skill),[]);
 assert.notEqual(skillKey({slug:'a:b',version:'c'}),skillKey({slug:'a',version:'b:c'}));
});
test('inbox address validation', () => {
 assert.ok(validInboxAddress('frontdesk@logiclemonai.com'));
 assert.ok(!validInboxAddress('a@b'));
 assert.ok(!validInboxAddress('a b@example.com'));
});
test('missing version is not executable even if catalog flags it active', () => {
 const unversioned={...skill,version:''};
 assert.ok(validateDraft({...emptyDraft(),name:'Agent',purpose:'Research',skills:[unversioned]},[unversioned]).length);
});
