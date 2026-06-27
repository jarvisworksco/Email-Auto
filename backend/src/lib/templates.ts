/**
 * Email templates — Lithuanian cold outreach sequences.
 * 4-step sequence: cold → followup1 → followup2 → final
 */

export interface EmailTemplate {
  type: "cold" | "followup1" | "followup2" | "final";
  subject: string;
  body: string;
  delayDays: number;
}

export const DEFAULT_SEQUENCE: EmailTemplate[] = [
  {
    type: "cold",
    delayDays: 0,
    subject: "{{company}} — kaip atrodote žmonėms, kurie jus randa internete?",
    body: `Sveiki {{firstName}},

{{personalizedOpening}}

Trumpai apie save — esu Matas Bašinskas, kuriu konversijai pritaikytas svetaines paslaugų verslams Lietuvoje. Padedu ne tik sukurti puslapį, bet ir sistemą, kuri faktiškai atneša naujų klientų: SEO, automatinis atsiliepimų rinkimas, praleisto skambučio SMS atsakymas.

Vienas iš mano klientų (arboristas) per 3 mėnesius tapo TOP 3 Google paieškoje ir surinko 100+ atsiliepimų — visa tai automatiškai.

Ar turite 10 minučių šią savaitę trumpam pokalbiui? Pažiūrėčiau kaip dabar atrodo jūsų buvimas internete ir pasakysiu ką matau.

—
Matas Bašinskas | JarvisCo
+370 676 99395 | jarvisweb.lt`,
  },
  {
    type: "followup1",
    delayDays: 3,
    subject: "Re: {{company}} — ar gavote mano žinutę?",
    body: `Sveiki {{firstName}},

Parašiau prieš keletą dienų dėl jūsų verslo buvimo internete. Gal neatėjo?

Jei šiuo metu neaktualu — visai suprantu, tiesiog parašykit "stabdo" ir daugiau netrukdysiu.

O jei įdomu — mielai pakalbėčiau 10 minučių.

—
Matas
+370 676 99395`,
  },
  {
    type: "followup2",
    delayDays: 7,
    subject: "{{firstName}}, vienas klausimas",
    body: `Sveiki {{firstName}},

Tiesiog vienas klausimas: ar jūsų svetainė šiuo metu generuoja naujų klientų?

Jei taip — puiku, tęskite.
Jei ne — galiu parodyti kaip mano klientai tai daro. Užtrunka 10 min.

Ką atsakysit?

—
Matas | JarvisCo`,
  },
  {
    type: "final",
    delayDays: 14,
    subject: "Paskutinis pasiūlymas, {{firstName}}",
    body: `Sveiki {{firstName}},

Būtent dabar siūlau ypatingą sąlygą pirmiems klientams:

Svetainė + automatizacijos (SEO, atsiliepimų rinkimas, praleisto skambučio SMS) — viskas už 47€/mėn.

Pirmiems 5 klientams — nemokamas mėnuo. Jei po 30 dienų nematysite rezultato — nieko nemokate.

Ar norite pasikalbėti?

—
Matas Bašinskas
+370 676 99395
jarvisweb.lt`,
  },
];

/**
 * Render a template with lead data.
 */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);
}

/**
 * Build personalization variables from a lead.
 */
export function buildVars(lead: {
  firstName: string;
  lastName: string;
  company: string;
  city: string;
  industry: string;
  jobTitle: string;
  personalizedOpening?: string;
}): Record<string, string> {
  return {
    firstName: lead.firstName || "savininke",
    lastName: lead.lastName,
    company: lead.company || "jūsų įmonė",
    city: lead.city || "Lietuva",
    industry: lead.industry || "paslaugų verslas",
    jobTitle: lead.jobTitle || "vadovas",
    personalizedOpening: lead.personalizedOpening ?? "",
  };
}
