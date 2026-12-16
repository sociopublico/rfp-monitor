const CODES = `
AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ
CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO
FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE
JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO
MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW
PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM
TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW
`.trim().split(/\s+/)

const ALIASES: Record<string, readonly string[]> = {
  US: ["USA", "EEUU", "EE.UU.", "EE. UU.", "United States of America", "Estados Unidos de América"],
  GB: ["UK", "U.K.", "Britain", "Great Britain", "Inglaterra", "England", "Gran Bretaña"],
  AE: ["UAE", "U.A.E.", "EAU"],
  NL: ["Holland", "Holanda"],
  CZ: ["Czech Republic", "República Checa"],
  CI: ["Ivory Coast", "Costa de Marfil"],
  CD: ["DRC", "RDC", "DR Congo", "Democratic Republic of the Congo"],
  TR: ["Turkey"],
  SZ: ["Swaziland", "Suazilandia"],
  VA: ["Vatican", "Vaticano", "Holy See", "Santa Sede"],
  PS: ["Palestine", "Palestina"],
  MO: ["Macau"],
}

export type Country = {
  code: string
  en: string
  es: string
  aliases: readonly string[]
}

const NAMES: Record<string, { en: string; es: string }> = {
  FK: { en: "Islas Malvinas", es: "Islas Malvinas" },
}

const english = new Intl.DisplayNames(["en"], { type: "region" })
const spanish = new Intl.DisplayNames(["es"], { type: "region" })

export const COUNTRIES: Country[] = CODES.map((code) => ({
  code,
  en: NAMES[code]?.en ?? english.of(code) ?? code,
  es: NAMES[code]?.es ?? spanish.of(code) ?? code,
  aliases: ALIASES[code] ?? [],
})).sort((left, right) => left.en.localeCompare(right.en, "en"))

const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]))

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function compact(value: string) {
  return fold(value).replace(/ /g, "")
}

function nameMatches(name: string, folded: string) {
  const text = fold(name)
  if (text.startsWith(folded)) return true
  return text.split(" ").some((word) => word.startsWith(folded))
}

function countryMatches(country: Country, folded: string, compactQuery: string) {
  if (country.code.toLowerCase() === compactQuery) return true
  if (nameMatches(country.en, folded) || nameMatches(country.es, folded)) return true
  return country.aliases.some((alias) => nameMatches(alias, folded) || compact(alias) === compactQuery)
}

export function searchCountries(query: string) {
  const folded = fold(query)
  if (!folded) return COUNTRIES
  const compactQuery = folded.replace(/ /g, "")
  const exact = compactQuery.length === 2 ? compactQuery.toUpperCase() : ""
  return COUNTRIES.filter((country) => countryMatches(country, folded, compactQuery)).sort((left, right) => {
    if (left.code === exact) return -1
    if (right.code === exact) return 1
    return left.en.localeCompare(right.en, "en")
  })
}

export function resolveCountry(value: string | null | undefined) {
  const raw = value?.trim() ?? ""
  if (!raw) return null
  const upper = raw.toUpperCase()
  if (BY_CODE.has(upper)) return upper
  const folded = fold(raw)
  const compactQuery = folded.replace(/ /g, "")
  const hits = COUNTRIES.filter((country) => {
    if (fold(country.en) === folded || fold(country.es) === folded) return true
    return country.aliases.some((alias) => fold(alias) === folded || compact(alias) === compactQuery)
  })
  return hits.length === 1 ? hits[0].code : null
}

export function countryLabel(value: string | null | undefined) {
  const raw = value?.trim() ?? ""
  if (!raw) return ""
  const code = resolveCountry(raw)
  if (!code) return raw
  return BY_CODE.get(code)?.en ?? code
}

export function countryStoredValues(code: string) {
  const country = BY_CODE.get(code)
  if (!country) return [code]
  return [...new Set([country.code, country.en, country.es, ...country.aliases])]
}
