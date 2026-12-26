/* Makes examples/Lozema.Admin/Host/Identity/common-passwords.bin from a list of leaked passwords, the most used first:
     node build/common-passwords.mjs <list>
   The list is xato-net-10-million-passwords-1000000.txt of SecLists (MIT), see THIRD-PARTY-NOTICES.md. Only passwords that are long enough for the
   application count, in small letters. Kept are six bytes of the SHA-256 of each one, sorted, so that no word of the list stands in the repository. */
import crypto from 'node:crypto';
import fs from 'node:fs';

const SHORTEST = 12;
const MOST = 20_000;
const BYTES = 6;
const words = [...new Set(fs.readFileSync(process.argv[2], 'utf8').split(/\r?\n/).filter(word => word.length >= SHORTEST).map(word => word.toLowerCase()))].slice(0, MOST);
const marks = words.map(word => crypto.createHash('sha256').update(word).digest().subarray(0, BYTES)).toSorted(Buffer.compare);
fs.writeFileSync(new URL('../examples/Lozema.Admin/Host/Identity/common-passwords.bin', import.meta.url), Buffer.concat(marks));
console.log(`common passwords: ${marks.length}`);
