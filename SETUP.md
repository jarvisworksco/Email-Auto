# Email Auto — Setup Guide

## Kas čia yra

Pilna šaltų emailų automatizacijos sistema Lietuvos B2B outreach'ui. Viskas veikia tavo kompiuteryje nemokamai.

---

## Ką reikia padaryti (TODO)

### 1. Įsidiegti priklausomybes

```bash
# Backend
cd "Google Drive/My Drive/Email auto/backend"
npm install

# Frontend
cd "../frontend"
npm install
```

### 2. Gauti API raktus (visi nemokami pradedant)

#### Anthropic (Claude) — AI personalizacija
1. Eik į https://console.anthropic.com
2. Užsiregistruok / prisijunk
3. Settings → API Keys → Create Key
4. Nukopijuok ir įrašyk į Settings puslapį (arba .env)

#### Apollo.io — Leadų paieška
1. https://app.apollo.io
2. Registruokis (nemokama)
3. Settings → Integrations → API Key
4. Nemokama: 500 paieškų/mėn

#### Hunter.io — Email paieška
1. https://hunter.io
2. Registruokis (nemokama)
3. API → API Key
4. Nemokama: 25 paieškos/mėn

#### DeBounce — Email validacija
1. https://debounce.io
2. Registruokis (nemokama)
3. Dashboard → API Key
4. Nemokama: 50 patikrinimų/mėn

#### Gmail API — Laiškų siuntimas
1. Eik į https://console.cloud.google.com
2. Sukurk naują projektą (pvz. "EmailAuto")
3. Meniu kairėje: APIs & Services → Library
4. Ieškok "Gmail API" → Įjunk
5. Credentials → Create Credentials → OAuth client ID
6. Application type: Web application
7. Name: EmailAuto
8. Authorized redirect URI: `http://localhost:4000/api/auth/gmail/callback`
9. Sukurk → Download JSON
10. Gautą failą pervadink į `credentials.json` ir padėk į `backend/` aplanką

### 3. Paleisti sistemą

```bash
# Terminalo langas 1 — backend
cd "Google Drive/My Drive/Email auto/backend"
cp ../.env.example .env
# Užpildyk .env su savais raktais
npm run dev

# Terminalo langas 2 — frontend
cd "Google Drive/My Drive/Email auto/frontend"
npm run dev
```

### 4. Atidaryk naršyklėje

- **App:** http://localhost:3000
- **Backend API:** http://localhost:4000/api/health

### 5. Prijunk Gmail

1. Eik į http://localhost:3000/settings
2. Spausk "Prijungti Gmail"
3. Leisk teises Google'e
4. Grįžk į app — turėtų rodyti "Prijungta"

---

## Kaip naudotis

### 1. Pridėk leadus
- Rankiniu būdu per "Leads" puslapį
- Importuok CSV
- Naudok Apollo paiešką (rekomenduojama)

### 2. Sukurk seką
- Eik į "Sequences" → sukurk naują
- Bus sukurti 4 numatytieji lietuviški šablonai
- Gali redaguoti subject lines ir body tiesiogiai

### 3. Sukurk kampaniją
- "Campaigns" → Nauja kampanija
- Pasirink dienos limitą (pradėk nuo 20-30)

### 4. Pradėk siuntimą
- "Campaigns" → Pradėti
- Arba naudok `/api/send/campaign` (POST) per API
- Sistema automatiškai ribos iki tavo nustatyto limito per dieną

### 5. Sek atsakymus
- "Replies" puslapyje spausk "Tikrinti Gmail"
- Sistema automatiškai klasifikuos su Claude ir atnaujins leadų statusą

---

## Automatinis siuntimas (papildoma)

Norint siųsti automatiškai kas valandą, pridėk cron job'ą:

```bash
# Siųsti kas valandą
0 * * * * curl -X POST http://localhost:4000/api/send/process
```

---

## Kainos (lengvai ~$5-15/mėn)

| Paslauga | Kaina | Naudojimas |
|---|---|---|
| Gmail | Nemokama | Siuntimas (500/dieną) |
| Apollo.io | Nemokama | Leadų paieška |
| Hunter.io | Nemokama | Email paieška |
| DeBounce | Nemokama | Email validacija |
| Claude API | ~$5-15/mėn | AI personalizacija |
| **Viso** | **~$5-15/mėn** | |

---

## Jei kas nors neveikia

1. Patikrink ar backend'as veikia: `curl http://localhost:4000/api/health`
2. Patikrink .env failą — ar visi raktai teisingi
3. Patikrink ar Gmail credentials.json yra `backend/` aplanke
4. Parašyk — padėsiu

---

## Protingi patarimai

1. **Pradėk lėtai** — 20 emailų/dieną pirmą savaitę, po to lėtai didink
2. **Naudok Apollo** — geriausia kokybė/ kaina ratio LT leadams
3. **Sek atsakymus** — atsakymas per 24h žymiai padidina susitikimo tikimybę
4. **Personlizuok** — Claude generuoja asmeninį opening kiekvienam leadui
5. **Nesiųsk savaitgalį** — B2B atsakymų rate blogesnis