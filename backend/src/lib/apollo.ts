/**
 * Apollo.io API integration — lead search and enrichment.
 * Docs: https://apolloio.github.io/apollo-api-docs/
 */

import { z } from "zod";

const APOLLO_BASE = "https://api.apollo.io/v1";

const ApolloOrganizationSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  website_url: z.string().optional(),
  domain: z.string().optional(),
  logo_url: z.string().optional(),
  industry: z.string().optional(),
  employees_count: z.string().optional(),
  twitter_url: z.string().optional(),
  linkedin_url: z.string().optional(),
  facebook_url: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  annual_revenue: z.string().optional(),
});

const ApolloPersonSchema = z.object({
  id: z.string(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  name: z.string().optional(),
  title: z.string().optional(),
  linkedin_url: z.string().optional(),
  facebook_url: z.string().optional(),
  twitter_url: z.string().optional(),
  email: z.string().optional(),
  phone_number: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
});

const ApolloPeopleSearchSchema = z.object({
  people: z.array(
    ApolloPersonSchema.extend({
      organization: ApolloOrganizationSchema.optional(),
      organization_id: z.string().optional(),
    })
  ),
  pagination: z.object({
    page: z.number(),
    per_page: z.number(),
    total_entries: z.number(),
    total_pages: z.number(),
  }),
});

export type ApolloPerson = z.infer<typeof ApolloPersonSchema>;
export type ApolloOrganization = z.infer<typeof ApolloOrganizationSchema>;

export interface ApolloSearchParams {
  jobTitles?: string[];
  personLocations?: string[];
  organizationLocations?: string[];
  organizationDomains?: string[];
  organizationIndustries?: string[];
  organizationNumEmployeesRanges?: string[];
  qKeywords?: string;
  page?: number;
  perPage?: number;
  contactEmailStatus?: ("verified" | "unverified" | "likely_to_engage" | "available")[];
}

export interface ApolloSearchResult {
  people: Array<ApolloPerson & { organization?: ApolloOrganization }>;
  totalEntries: number;
  totalPages: number;
  page: number;
}

export class ApolloClient {
  private apiKey: string;

  constructor(apiKey: string) {
    if (!apiKey) throw new Error("Apollo API key is required");
    this.apiKey = apiKey;
  }

  /**
   * Search for people matching criteria.
   * Returns up to perPage results per page.
   */
  async searchPeople(params: ApolloSearchParams): Promise<ApolloSearchResult> {
    const body: Record<string, unknown> = {
      page: params.page ?? 1,
      per_page: params.perPage ?? 25,
    };

    if (params.jobTitles?.length) body.person_titles = params.jobTitles;
    if (params.personLocations?.length) body.person_locations = params.personLocations;
    if (params.organizationLocations?.length) body.organization_locations = params.organizationLocations;
    if (params.organizationDomains?.length) body.q_organization_domains_list = params.organizationDomains;
    if (params.organizationIndustries?.length) body.organization_industries = params.organizationIndustries;
    if (params.organizationNumEmployeesRanges?.length) {
      body.organization_num_employees_ranges = params.organizationNumEmployeesRanges;
    }
    if (params.qKeywords) body.q_keywords = params.qKeywords;
    if (params.contactEmailStatus?.length) body.contact_email_status = params.contactEmailStatus;

    const resp = await fetch(`${APOLLO_BASE}/mixed_people/search`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache",
      },
      body: JSON.stringify({
        ...body,
        api_key: this.apiKey,
      }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Apollo API error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    const parsed = ApolloPeopleSearchSchema.parse(data);

    return {
      people: parsed.people,
      totalEntries: parsed.pagination.total_entries,
      totalPages: parsed.pagination.total_pages,
      page: parsed.pagination.page,
    };
  }

  /**
   * Enrich a single person by email or LinkedIn URL.
   * Returns null if not found.
   */
  async enrichPerson(params: { email?: string; linkedinUrl?: string }): Promise<ApolloPerson | null> {
    const body: Record<string, unknown> = {};
    if (params.email) body.email = params.email;
    if (params.linkedinUrl) body.linkedin_url = params.linkedinUrl;
    body.api_key = this.apiKey;

    const resp = await fetch(`${APOLLO_BASE}/people/match`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      if (resp.status === 404) return null;
      const text = await resp.text();
      throw new Error(`Apollo enrich error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    if (!data.person) return null;
    return ApolloPersonSchema.parse(data.person);
  }

  /**
   * Enrich a company by domain.
   */
  async enrichCompany(domain: string): Promise<ApolloOrganization | null> {
    const resp = await fetch(`${APOLLO_BASE}/organizations/enrich?domain=${encodeURIComponent(domain)}&api_key=${this.apiKey}`, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });

    if (!resp.ok) {
      if (resp.status === 404) return null;
      const text = await resp.text();
      throw new Error(`Apollo company enrich error ${resp.status}: ${text}`);
    }

    const data = await resp.json();
    if (!data.organization) return null;
    return ApolloOrganizationSchema.parse(data.organization);
  }
}

/**
 * Helper: convert Apollo person to our Lead format.
 */
export function apolloToLead(person: ApolloPerson & { organization?: ApolloOrganization }): {
  firstName: string;
  lastName: string;
  email: string;
  company: string;
  companyDomain: string;
  companySize: string;
  industry: string;
  jobTitle: string;
  linkedinUrl: string;
  apolloId: string;
  location: string;
  phone: string;
} {
  const org = person.organization;
  const employees = org?.employees_count ? parseInt(org.employees_count, 10) : 0;
  let companySize = "unknown";
  if (employees > 0 && employees <= 10) companySize = "1-10";
  else if (employees <= 50) companySize = "11-50";
  else if (employees <= 200) companySize = "51-200";
  else if (employees <= 500) companySize = "201-500";
  else if (employees > 500) companySize = "500+";

  return {
    firstName: person.first_name ?? "",
    lastName: person.last_name ?? "",
    email: person.email ?? "",
    company: org?.name ?? "",
    companyDomain: org?.domain ?? "",
    companySize,
    industry: org?.industry ?? "",
    jobTitle: person.title ?? "",
    linkedinUrl: person.linkedin_url ?? "",
    apolloId: person.id,
    location: [person.city, person.country].filter(Boolean).join(", "),
    phone: person.phone_number ?? "",
  };
}
