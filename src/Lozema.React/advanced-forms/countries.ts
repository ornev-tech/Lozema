/* The calling codes of ITU-T E.164 with their countries. The first country of a code is taken when a number does not tell more. */
const CODES = `1:US,CA 1242:BS 1246:BB 1264:AI 1268:AG 1284:VG 1340:VI 1345:KY 1441:BM 1473:GD 1649:TC 1658:JM 1664:MS 1670:MP 1671:GU 1684:AS 1721:SX 1758:LC 1767:DM 1784:VC 1787:PR 1809:DO 1829:DO 1849:DO 1868:TT 1869:KN 1876:JM 1939:PR
7:RU,KZ 20:EG 211:SS 212:MA,EH 213:DZ 216:TN 218:LY 220:GM 221:SN 222:MR 223:ML 224:GN 225:CI 226:BF 227:NE 228:TG 229:BJ 230:MU 231:LR 232:SL 233:GH 234:NG 235:TD 236:CF 237:CM 238:CV 239:ST 240:GQ 241:GA 242:CG 243:CD 244:AO 245:GW 246:IO 248:SC 249:SD 250:RW 251:ET 252:SO 253:DJ 254:KE 255:TZ 256:UG 257:BI 258:MZ 260:ZM 261:MG 262:RE,YT 263:ZW 264:NA 265:MW 266:LS 267:BW 268:SZ 269:KM 27:ZA 290:SH 291:ER 297:AW 298:FO 299:GL
30:GR 31:NL 32:BE 33:FR 34:ES 350:GI 351:PT 352:LU 353:IE 354:IS 355:AL 356:MT 357:CY 358:FI,AX 359:BG 36:HU 370:LT 371:LV 372:EE 373:MD 374:AM 375:BY 376:AD 377:MC 378:SM 380:UA 381:RS 382:ME 383:XK 385:HR 386:SI 387:BA 389:MK 39:IT,VA 40:RO 41:CH 420:CZ 421:SK 423:LI 43:AT 44:GB,GG,IM,JE 45:DK 46:SE 47:NO,SJ 48:PL 49:DE
500:FK 501:BZ 502:GT 503:SV 504:HN 505:NI 506:CR 507:PA 508:PM 509:HT 51:PE 52:MX 53:CU 54:AR 55:BR 56:CL 57:CO 58:VE 590:GP,BL,MF 591:BO 592:GY 593:EC 594:GF 595:PY 596:MQ 597:SR 598:UY 599:CW,BQ
60:MY 61:AU,CC,CX 62:ID 63:PH 64:NZ 65:SG 66:TH 670:TL 672:NF 673:BN 674:NR 675:PG 676:TO 677:SB 678:VU 679:FJ 680:PW 681:WF 682:CK 683:NU 685:WS 686:KI 687:NC 688:TV 689:PF 690:TK 691:FM 692:MH
81:JP 82:KR 84:VN 850:KP 852:HK 853:MO 855:KH 856:LA 86:CN 880:BD 886:TW 90:TR 91:IN 92:PK 93:AF 94:LK 95:MM 960:MV 961:LB 962:JO 963:SY 964:IQ 965:KW 966:SA 967:YE 968:OM 970:PS 971:AE 972:IL 973:BH 974:QA 975:BT 976:MN 977:NP 98:IR 992:TJ 993:TM 994:AZ 995:GE 996:KG 998:UZ`;

const byCode = new Map(CODES.split(/\s+/).map(entry => {
  const [code = '', countries = ''] = entry.split(':');
  return [code, countries.split(',')] as const;
}));
/** Country to its calling code. A country with several codes has the first one here. */
export const callingCodes: ReadonlyMap<string, string> = new Map([...byCode].toReversed().flatMap(([code, countries]) => countries.map(country => [country, code] as const)));

/** `+966112345678` as its country and the rest. `preferred` decides between countries that share a code. */
export const splitPhone = (value: string, preferred: string): { country: string; code: string; rest: string } | null => {
  const digits = value.replace('+', '');
  for (let length = 4; length > 0; length--) {
    const code = digits.slice(0, length);
    const countries = byCode.get(code);
    if (countries && code.length === length) return { country: countries.includes(preferred) ? preferred : countries[0]!, code, rest: digits.slice(length) };
  }
  return null;
};

export type PhoneProblem = 'notPhone' | 'noCode' | 'shortPhone' | 'longPhone';
export interface ReadPhone {
  value: string | null;
  country: string;
  problem: PhoneProblem | null;
}
/* A code of an area belongs to the number: the whole of it counts in E.164. */
const LEAST = 8;
const MOST = 15;

/** What was typed, in either digits, with or without a country code, as an international number. `plain` has Latin digits. */
export const readPhone = (plain: string, country: string): ReadPhone => {
  const digits = plain.replace(/[\s().\-/]/g, '').replace(/^00/, '+');
  if (!digits || digits === '+') return { value: null, country, problem: null };
  if (!/^\+?\d+$/.test(digits)) return { value: null, country, problem: 'notPhone' };
  let found = { country, code: callingCodes.get(country) ?? '', rest: digits };
  if (digits.startsWith('+')) {
    const split = splitPhone(digits, country);
    if (!split) return { value: null, country, problem: 'noCode' };
    found = split;
  }
  /* The zero before a national number is not dialed from abroad. In Italy it is a part of the number. */
  const rest = found.code === '39' ? found.rest : found.rest.replace(/^0/, '');
  const size = found.code.length + rest.length;
  return { value: rest ? `+${found.code}${rest}` : null, country: found.country, problem: !rest || size < LEAST ? 'shortPhone' : size > MOST ? 'longPhone' : null };
};
