import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../v15-client.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../v30-experience.css',import.meta.url),'utf8');
test('onboarding waits for saved declarations',()=>{assert.match(js,/await refreshPrivacy\(\)\.catch/);assert.match(js,/if\(!privacyLoaded\)throw Error/)});
test('age and optional wellness consent remain distinct',()=>{assert.match(js,/if\(!adultChoice.checked\)/);assert.match(js,/wellnessChoice.checked\?\["wellness"\]:\[\]/)});
test('onboarding isolates dashboard presentation',()=>{assert.match(css,/#portal\.v30-onboarding-pending > :not\(#privacyControls\)/);assert.match(js,/!privacyLoaded\|\|!complete/)});
