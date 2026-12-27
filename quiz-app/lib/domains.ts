/**
 * The six sections of the official Google Cloud "Professional Machine Learning Engineer
 * Certification exam guide". `id` is the section number, and it is what `Question.domain`
 * stores — so the data file stays readable against the published guide.
 *
 * `weight` is the section's share of the real exam. It is NOT the share of this question
 * bank (a community dump over-weights §2/§3), so the UI shows both: your accuracy per
 * domain, next to how much the exam actually cares about that domain.
 */
export type Domain = {
  id: number; // 1..6 — "Section N" in the exam guide
  name: string; // short label for chips and badges
  title: string; // the guide's own section title
  weight: number; // ~% of the real exam
  blurb: string; // what this section actually tests
};

export const DOMAINS: Domain[] = [
  {
    id: 1,
    name: "Low-code",
    title: "Architecting low-code AI solutions",
    weight: 13,
    blurb: "BigQuery ML, AutoML, pre-trained AI APIs, Model Garden.",
  },
  {
    id: 2,
    name: "Data & collab",
    title: "Collaborating within and across teams to manage data and models",
    weight: 16,
    blurb: "Data prep, PII, Feature Store, notebooks, experiments, evaluation metrics.",
  },
  {
    id: 3,
    name: "Training",
    title: "Scaling prototypes into ML models",
    weight: 21,
    blurb: "Model choice, custom training, tuning, training hardware, distribution.",
  },
  {
    id: 4,
    name: "Serving",
    title: "Serving and scaling models",
    weight: 20,
    blurb: "Endpoints, containers, Model Registry, rollout, latency, edge.",
  },
  {
    id: 5,
    name: "Pipelines",
    title: "Automating and orchestrating ML pipelines",
    weight: 18,
    blurb: "Vertex AI Pipelines, Kubeflow, TFX, retraining, CI/CD/CT.",
  },
  {
    id: 6,
    name: "Monitoring",
    title: "Monitoring AI solutions",
    weight: 13,
    blurb: "Drift and skew detection, explainability, bias, securing AI systems.",
  },
];

/**
 * The five content domains of the AWS "Certified AI Practitioner (AIF-C01)" exam guide, with the
 * guide's own weightings. `Question.domain` in data/aif-questions.json stores the `id`.
 */
export const AIF_DOMAINS: Domain[] = [
  {
    id: 1,
    name: "AI & ML",
    title: "Fundamentals of AI and ML",
    weight: 20,
    blurb: "Learning types, use cases, AWS AI services, the ML lifecycle, model metrics.",
  },
  {
    id: 2,
    name: "Generative AI",
    title: "Fundamentals of Generative AI",
    weight: 24,
    blurb: "Tokens, embeddings, model types, capabilities and limits, Bedrock, Amazon Q, pricing.",
  },
  {
    id: 3,
    name: "Foundation models",
    title: "Applications of Foundation Models",
    weight: 28,
    blurb: "Model selection, inference parameters, RAG, agents, prompting, fine-tuning, evaluation.",
  },
  {
    id: 4,
    name: "Responsible AI",
    title: "Guidelines for Responsible AI",
    weight: 14,
    blurb: "Bias and fairness, Guardrails, Clarify, transparency, explainability, legal risks.",
  },
  {
    id: 5,
    name: "Security",
    title: "Security, Compliance, and Governance for AI Solutions",
    weight: 14,
    blurb: "IAM, encryption, PrivateLink, Macie, CloudTrail, Audit Manager, data governance.",
  },
];

// Study groups and weights follow /ccna/notes/guide. The older practice bank also covers
// material outside that guide, including EIGRP, QoS and REST.
export const CCNA_DOMAINS: Domain[] = [
  {
    id: 1, name: "Infrastructure", weight: 25,
    title: "Network Infrastructure and Connectivity",
    blurb: "Ethernet, cabling, IP addressing, wireless, DHCP and virtualisation.",
  },
  {
    id: 2, name: "Switching", weight: 25,
    title: "Switching and Network Access",
    blurb: "VLANs, trunks, EtherChannel, spanning tree and neighbour discovery.",
  },
  {
    id: 3, name: "IP routing", weight: 20,
    title: "IP Routing",
    blurb: "Routing tables, static routes, OSPF and first-hop redundancy.",
  },
  {
    id: 4, name: "Services & security", weight: 20,
    title: "Network Services and Security",
    blurb: "Device access, switch security, VPNs, ACLs and NAT.",
  },
  {
    id: 5, name: "Operations", weight: 10,
    title: "AI, and Network Operations and Management",
    blurb: "Controllers, automation, configuration management, SNMP and syslog.",
  },
];

export function getDomain(id: number): Domain | undefined {
  return DOMAINS.find((d) => d.id === id);
}

/**
 * Sections are deliberately NOT colour-coded. Green and red are load-bearing in this app —
 * they mean "you got it right / you got it wrong" on the options, the verdict and the minimap.
 * Spending them on section identity, which carries no valence, made a §4 badge read as a wrong
 * answer. Colour here tracks your score instead: see PASS_MARK.
 */
export const PASS_MARK = 70; // % — at or above this a section reads as strong, below it as weak

/**
 * Narrow a run to the selected sections. An empty selection means "no filter" rather than
 * "no questions", which is what keeps the run from ever emptying — deselecting the last
 * section restores the full bank instead of leaving nothing to answer.
 */
export function filterByDomain(order: number[], domains: number[], domainOf: (i: number) => number): number[] {
  if (domains.length === 0) return order;
  const wanted = new Set(domains);
  const filtered = order.filter((i) => wanted.has(domainOf(i)));
  // A selection that matches nothing would render an empty run and crash the card. That needs
  // a malformed bank (a section with zero questions), but the component must not have to trust it.
  return filtered.length > 0 ? filtered : order;
}
