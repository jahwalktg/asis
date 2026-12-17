// 맡아 두는 기간이 지난 문서를 실제로 지운다. 비밀 값 없이 돈다(규칙이 기간 지난 것만 지우게 해 준다)
import fs from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
globalThis.YS = {}; vm.runInThisContext(fs.readFileSync(fileURLToPath(new URL('../js/store.js', import.meta.url)), 'utf8'));
console.log('지운 묶음', await YS.sweep());
