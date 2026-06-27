/**
 * Claude API integration — AI personalization and reply classification.
 * Uses Anthropic SDK.
 */

import Anthropic from "@anthropic-ai/sdk";

export interface PersonalizationContext {
  firstName: string;
  lastName: string;
  company: string;
  industry: string;
  jobTitle: string;
  city: string;
  hasWebsite: boolean;
  websiteUrl: string;
  linkedinUrl: string;
  googleRating?: number;
  reviewCount?: number;
  companySize: string;
}

export interface PersonalizationResult {
  openingParagraph: string;
  hook: string;
  cta: string;
  reasoning: string;
}

export interface ReplyClassification {
  intent: "interested" | "meeting" | "not_interested" | "question" | "spam" | "out_of_office" | "unsubscribe";
  confidence: number;
  summary: string;
  suggestedResponse: string;
}

export class ClaudeClient {
  private client: Anthropic;
  private model: string;

  constructor(apiKey: string, model = "claude-sonnet-4-20250514") {
    if (!apiKey) throw new Error("Anthropic API key is required");
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  /**
   * Generate a personalized opening paragraph for a cold email in Lithuanian.
   */
  async generatePersonalization(ctx: PersonalizationContext): Promise<PersonalizationResult> {
    const prompt = `Tu esi aukštos kokybės B2B copywriter'is, rašantis lietuviškai. Tavo klientas — Matas Bašinskas, kuris kuria svetaines ir augimo automatizacijas paslaugų verslams Lietuvoje (santechnikai, stogdengiai, arboristai, valytojai, grožio salonai, autoservisai). Jo pasiūlymas: svetainė 500€ arba augimo prenumerata 47€/mėn (svetainė + SEO + atsiliepimų rinkimas + praleisto skambučio SMS).

Sugeneruok TIKSLIAI VIENĄ personalizuotą atidarymo pastraipą (3-4 sakinius) šaltam el. laiškui.

KONTEKSTAS APIE LEAD'Ą:
- Vardas: ${ctx.firstName} ${ctx.lastName}
- Pareigos: ${ctx.jobTitle || "savininkas/vadovas"}
- Įmonė: ${ctx.company}
- Sritis: ${ctx.industry || "paslaugų verslas"}
- Miestas: ${ctx.city || "Lietuva"}
- Įmonės dydis: ${ctx.companySize}
- Ar turi svetainę: ${ctx.hasWebsite ? "taip" : "ne"}
- Svetainės URL: ${ctx.websiteUrl || "nėra"}
${ctx.googleRating ? `- Google reitingas: ${ctx.googleRating}★ (${ctx.reviewCount ?? 0} atsiliepimų)` : ""}

REIKALAVIMAI:
1. Rašyk lietuviškai, formaliu registru (Jūs, ne Tu)
2. 3-4 sakiniai, ne daugiau
3. PRIVALUMAS: paminėti kažką KONKRETAUS apie jų verslą (miestą, sritį, dydį, situaciją)
4. NENAUDOK šių banalių frazių: "dominu jūsų rinkos", "galime padėti", "esame patyrę", "kviečiame bendradarbiauti"
5. Skambėkite kaip žmogus, kuris TIKRAI pažiūrėjo į jų verslą, o ne siuntė masinį laišką
6. Jei neturi svetainės — natūraliai paminėk tai kaip pastebėjimą
7. Jei turi svetainę — galima paminėti kažką apie tai kaip ji galėtų būti geresnė
8. Pabaigta natūraliu perėjimu prie siūlymo (bet NE pačiu siūlymu — tai bus atskira pastraipa)

Grąžink TIK JSON objektą su šiais laukais:
{
  "openingParagraph": "...",
  "hook": "viena eilutė, kuri patraukia dėmesį",
  "cta": "viena eilutė, koks kitas žingsnis",
  "reasoning": "viena eilutė, kodėl pasirinkai šį kampą"
}

Jokio papildomo teksto, jokių markdown formatavimų. Tik validus JSON.`;

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Claude did not return valid JSON");
    }

    return JSON.parse(jsonMatch[0]) as PersonalizationResult;
  }

  /**
   * Classify an incoming reply and suggest a response.
   */
  async classifyReply(replyBody: string, originalEmailSubject: string): Promise<ReplyClassification> {
    const prompt = `Tu esi B2B pardavimų asistentas, dirbantis su lietuviškais klientais. Tavo klientas Matas siunčia šaltus el. laiškus paslaugų verslams Lietuvoje siūlydamas svetainių kūrimą ir augimo automatizacijas.

ORIGINALAUS LAIŠKO TEMA: "${originalEmailSubject}"

GAUTAS ATSAKYMAS:
"""
${replyBody}
"""

UŽDUOTIS:
1. Klasifikuok atsakymą į VIENĄ iš šių kategorijų:
   - "interested" — teigiamas atsakymas, nori sužinoti daugiau, klausia apie kainą
   - "meeting" — aiškiai nori susitikimo ar skambučio
   - "not_interested" — aiškiai atsisako
   - "question" — turi konkretų klausimą, bet dar neapsisprendęs
   - "spam" — šlamštas, auto-atsakymas, nesusijęs
   - "out_of_office" — atostogų pranešimas
   - "unsubscribe" — prašo pašalinti iš sąrašo

2. Įvertink pasitikėjimą (0.0-1.0)

3. Parašyk trumpą santrauką (viena eilutė)

4. Sugeneruok siūlomą atsakymą lietuviškai (formaliu registru, Jūs):
   - Jei "interested" ar "meeting": pasiūlyk konkrečius laikus skambinti
   - Jei "question": atsakyk į klausimą trumpai ir pasiūlyk skambutį
   - Jei "not_interested": mandagiai padėkok, palik duris atviras
   - Jei "spam" ar "out_of_office": tuščias string
   - Jei "unsubscribe": patvirtink pašalinimą

Grąžink TIK JSON:
{
  "intent": "KATEGORIJA",
  "confidence": 0.0-1.0,
  "summary": "...",
  "suggestedResponse": "..."
}

Jokio papildomo teksto. Tik validus JSON.`;

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 800,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Claude did not return valid JSON");
    }

    return JSON.parse(jsonMatch[0]) as ReplyClassification;
  }

  /**
   * Generate a follow-up email based on previous attempt and lead context.
   */
  async generateFollowUp(params: {
    followUpNumber: number;
    leadContext: PersonalizationContext;
    previousSubject: string;
    previousBody: string;
  }): Promise<{ subject: string; body: string }> {
    const followUpGuidance: Record<number, string> = {
      1: "Švelnus priminimas. 2-3 sakiniai. Paminėk kad parašei prieš keletą dienų. Nesiteisink, tiesiog paklausk ar gavo.",
      2: "Pakeisk kampą. Paminėk konkretų skaičių ar faktą (pvz., kiek verslų panašioje situacijoje praranda klientų). Pasiūlyk 10 min skambutį.",
      3: "Paskutinis bandymas. Pasiūlyk kažką konkretaus ir nemokamo (pvz., nemokamą auditą). Trumpas, tiesus.",
    };

    const prompt = `Tu esi B2B copywriter'is, rašantis lietuviškai. Sugeneruok follow-up el. laišką.

KONTEKSTAS APIE LEAD'Ą:
- Vardas: ${params.leadContext.firstName}
- Įmonė: ${params.leadContext.company}
- Sritis: ${params.leadContext.industry}
- Miestas: ${params.leadContext.city}

ANKSTESNIS LAIŠKAS:
Tema: ${params.previousSubject}
Turinys: ${params.previousBody}

TAISYKLĖS:
- Lietuviškai, formaliu registru (Jūs)
- Follow-up numeris: ${params.followUpNumber}
- Gairės: ${followUpGuidance[params.followUpNumber]}
- 2-4 sakiniai, ne daugiau
- Aiškus CTA (ką daryti toliau)
- Skambėkite natūraliai, ne kaip šablonas

Grąžink TIK JSON:
{
  "subject": "tema",
  "body": "visas laiško turinys su pasirašymu"
}

Jokio papildomo teksto.`;

    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 500,
      messages: [{ role: "user", content: prompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Claude did not return valid JSON");
    }

    return JSON.parse(jsonMatch[0]);
  }
}
