/**
 * Seed database with sample Lithuanian leads for testing.
 * Usage: npm run db:seed
 */
import { initSchema, getDb, closeDb } from "./schema.js";
import { v4 as uuidv4 } from "uuid";
import dotenv from "dotenv";

dotenv.config();

const SAMPLE_LEADS = [
  { firstName: "Tomas", lastName: "Kazlauskas", email: "tomas@santechnika.lt", company: "UAB Santechnikos Paslaugos", jobTitle: "Direktorius", industry: "Santechnika", location: "Vilnius", companySize: "11-50" },
  { firstName: "Inga", lastName: "Petraitytė", email: "inga@stogdengystė.lt", company: "Stogų Meistrai", jobTitle: "Savininkė", industry: "Statyba", location: "Kaunas", companySize: "1-10" },
  { firstName: "Mantas", lastName: "Jurkštas", email: "mantas@arboristas.lt", company: "Želdynų priežiūra M.Jurkštas", jobTitle: "Savininkas", industry: "Apželdinimas", location: "Klaipėda", companySize: "1-10" },
  { firstName: "Rasa", lastName: "Kazlauskienė", email: "rasa@valymo.lt", company: "Švaros Namai", jobTitle: "Vadovė", industry: "Valymo paslaugos", location: "Vilnius", companySize: "11-50" },
  { firstName: "Linas", lastName: "Vitkus", email: "linas@autoservisas.lt", company: "Auto Master", jobTitle: "Meistras", industry: "Autoservisas", location: "Kaunas", companySize: "1-10" },
  { firstName: "Gintarė", lastName: "Mickienė", email: "gintare@groziosalonas.lt", company: "Grožio Studija Gintarė", jobTitle: "Savininkė", industry: "Grožio paslaugos", location: "Šiauliai", companySize: "1-10" },
  { firstName: "Darius", lastName: "Kalninas", email: "darius@elektrikas.lt", company: "Elektros Sprendimai", jobTitle: "Elektrikas", industry: "Elektros darbai", location: "Vilnius", companySize: "1-10" },
  { firstName: "Aistė", lastName: "Pavilnytė", email: "aiste@kirpykla.lt", company: "Kirpykla Aistė", jobTitle: "Šeimininkė", industry: "Kirpykla", location: "Panevėžys", companySize: "1-10" },
  { firstName: "Vykintas", lastName: "Rimgaila", email: "vykintas@paveikslu.lt", company: "Dažymo Paslaugos", jobTitle: "Dažytojas", industry: "Dažymas", location: "Klaipėda", companySize: "1-10" },
  { firstName: "Kristina", lastName: "Buožytė", email: "kristina@buhalterija.lt", company: "Buhalterinės Paslaugos KB", jobTitle: "Buhalterė", industry: "Buhalterija", location: "Vilnius", companySize: "1-10" },
];

async function seed() {
  initSchema();
  const db = getDb();

  const insert = db.prepare(`
    INSERT OR IGNORE INTO leads (id, first_name, last_name, email, company, job_title, industry, location, company_size, status, score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 50)
  `);

  let count = 0;
  for (const lead of SAMPLE_LEADS) {
    const result = insert.run(
      uuidv4(), lead.firstName, lead.lastName, lead.email,
      lead.company, lead.jobTitle, lead.industry, lead.location, lead.companySize
    );
    if (result.changes > 0) count++;
  }

  console.log(`✅ Seeded ${count} sample Lithuanian leads`);
  closeDb();
}

seed().catch(console.error);