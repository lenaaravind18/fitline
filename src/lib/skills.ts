// Skill taxonomy used for both resumes and job posts. Each skill has a canonical name and the
// spellings people actually use. Matching is a dictionary lookup over 1–3 word n-grams, so it is
// fast enough to run over thousands of job posts in the browser.

export type SkillCategory = 'Languages' | 'Frontend' | 'Backend' | 'Data' | 'AI/ML' | 'Cloud & DevOps' | 'Mobile' | 'Design' | 'Product & Business' | 'AI Tools' | 'Security' | 'Testing' | 'Enterprise'

const RAW: Record<SkillCategory, Record<string, string[]>> = {
  Languages: {
    Python: ['python', 'python3'],
    Java: ['java', 'java 8', 'java 11', 'java 17'],
    JavaScript: ['javascript', 'js', 'es6', 'ecmascript'],
    TypeScript: ['typescript', 'ts'],
    Go: ['golang', 'go lang', 'go'],
    'C++': ['c++', 'cpp'],
    'C#': ['c#', 'csharp', 'c sharp'],
    C: ['c programming', 'ansi c'],
    Rust: ['rust'],
    Ruby: ['ruby'],
    PHP: ['php'],
    Kotlin: ['kotlin'],
    Swift: ['swift'],
    Scala: ['scala'],
    R: ['r programming', 'rstudio', 'r language'],
    SQL: ['sql', 't-sql', 'tsql', 'pl/sql', 'plsql', 'ansi sql'],
    Bash: ['bash', 'shell scripting', 'shell script', 'powershell'],
    Elixir: ['elixir'],
  },
  Frontend: {
    React: ['react', 'react.js', 'reactjs', 'react js'],
    'Next.js': ['next.js', 'nextjs', 'next js'],
    Angular: ['angular', 'angularjs', 'angular.js'],
    'Vue.js': ['vue', 'vue.js', 'vuejs', 'nuxt'],
    Svelte: ['svelte', 'sveltekit'],
    HTML: ['html', 'html5'],
    CSS: ['css', 'css3', 'sass', 'scss', 'less'],
    'Tailwind CSS': ['tailwind', 'tailwindcss', 'tailwind css'],
    Redux: ['redux', 'redux toolkit', 'zustand', 'mobx'],
    'Web Performance': ['web performance', 'core web vitals', 'lighthouse'],
    Accessibility: ['accessibility', 'wcag', 'a11y'],
    Webpack: ['webpack', 'vite', 'rollup', 'esbuild'],
  },
  Backend: {
    'Node.js': ['node.js', 'nodejs', 'node js', 'node'],
    Express: ['express', 'express.js', 'expressjs', 'nestjs', 'nest.js'],
    Django: ['django'],
    Flask: ['flask', 'fastapi'],
    Spring: ['spring', 'spring boot', 'springboot', 'spring framework'],
    '.NET': ['.net', 'dotnet', 'asp.net', '.net core'],
    'Ruby on Rails': ['rails', 'ruby on rails'],
    'REST APIs': ['rest', 'restful', 'rest api', 'rest apis', 'restful apis', 'api design'],
    GraphQL: ['graphql', 'apollo'],
    gRPC: ['grpc', 'protobuf', 'protocol buffers'],
    Microservices: ['microservices', 'micro services', 'microservice', 'service oriented architecture', 'soa'],
    'Distributed Systems': ['distributed systems', 'distributed system', 'distributed computing'],
    'System Design': ['system design', 'systems design', 'scalable systems', 'high availability'],
    Kafka: ['kafka', 'apache kafka', 'kinesis', 'pulsar'],
    RabbitMQ: ['rabbitmq', 'message queue', 'message queues', 'sqs', 'pub/sub', 'pubsub'],
    Redis: ['redis', 'memcached'],
    PostgreSQL: ['postgresql', 'postgres', 'psql'],
    MySQL: ['mysql', 'mariadb'],
    MongoDB: ['mongodb', 'mongo'],
    Cassandra: ['cassandra', 'scylladb', 'dynamodb', 'nosql'],
    Elasticsearch: ['elasticsearch', 'elastic search', 'opensearch', 'solr'],
  },
  Data: {
    Excel: ['excel', 'ms excel', 'microsoft excel', 'advanced excel', 'vlookup', 'pivot tables'],
    'Power BI': ['power bi', 'powerbi'],
    Tableau: ['tableau'],
    Looker: ['looker', 'looker studio', 'data studio', 'metabase', 'superset'],
    Pandas: ['pandas', 'numpy'],
    Spark: ['spark', 'pyspark', 'apache spark'],
    Hadoop: ['hadoop', 'hive', 'hdfs', 'mapreduce'],
    Airflow: ['airflow', 'apache airflow', 'dagster', 'prefect'],
    dbt: ['dbt'],
    Snowflake: ['snowflake'],
    BigQuery: ['bigquery', 'big query'],
    Databricks: ['databricks', 'delta lake'],
    Redshift: ['redshift'],
    ETL: ['etl', 'elt', 'data pipelines', 'data pipeline', 'data ingestion'],
    'Data Modeling': ['data modeling', 'data modelling', 'dimensional modeling', 'star schema'],
    'Data Warehousing': ['data warehouse', 'data warehousing', 'data lake', 'lakehouse'],
    Statistics: ['statistics', 'statistical analysis', 'hypothesis testing', 'regression analysis', 'probability'],
    'A/B Testing': ['a/b testing', 'ab testing', 'a/b tests', 'experimentation', 'split testing'],
    'Data Visualization': ['data visualization', 'data visualisation', 'dashboards', 'dashboarding'],
    'Data Analysis': ['data analysis', 'data analytics', 'analytics', 'business intelligence', 'bi'],
  },
  'AI/ML': {
    'Machine Learning': ['machine learning', 'ml', 'predictive modeling', 'predictive modelling'],
    'Deep Learning': ['deep learning', 'neural networks', 'neural network'],
    PyTorch: ['pytorch', 'torch'],
    TensorFlow: ['tensorflow', 'keras'],
    'scikit-learn': ['scikit-learn', 'sklearn', 'scikit learn'],
    NLP: ['nlp', 'natural language processing', 'text mining'],
    'Computer Vision': ['computer vision', 'opencv', 'image processing'],
    LLMs: ['llm', 'llms', 'large language models', 'large language model', 'gpt', 'generative ai', 'genai', 'gen ai'],
    RAG: ['rag', 'retrieval augmented generation', 'vector database', 'vector databases', 'embeddings', 'pinecone', 'langchain', 'llamaindex'],
    MLOps: ['mlops', 'ml ops', 'mlflow', 'kubeflow', 'model deployment'],
    'Recommender Systems': ['recommender systems', 'recommendation systems', 'recommendation engine', 'personalization'],
  },
  'Cloud & DevOps': {
    AWS: ['aws', 'amazon web services', 'ec2', 's3', 'lambda', 'cloudformation'],
    Azure: ['azure', 'microsoft azure'],
    GCP: ['gcp', 'google cloud', 'google cloud platform'],
    Docker: ['docker', 'containers', 'containerization'],
    Kubernetes: ['kubernetes', 'k8s', 'eks', 'gke', 'aks', 'helm'],
    Terraform: ['terraform', 'infrastructure as code', 'iac', 'pulumi', 'ansible'],
    'CI/CD': ['ci/cd', 'cicd', 'ci cd', 'continuous integration', 'continuous delivery', 'jenkins', 'github actions', 'gitlab ci', 'argocd', 'argo cd'],
    Linux: ['linux', 'unix', 'ubuntu', 'red hat', 'rhel'],
    Git: ['git', 'github', 'gitlab', 'bitbucket', 'version control'],
    Observability: ['observability', 'monitoring', 'prometheus', 'grafana', 'datadog', 'splunk', 'new relic', 'opentelemetry'],
    SRE: ['sre', 'site reliability', 'site reliability engineering', 'incident management', 'on-call', 'on call'],
    Networking: ['networking', 'tcp/ip', 'dns', 'load balancing', 'cdn', 'bgp'],
  },
  Mobile: {
    Android: ['android', 'android sdk', 'jetpack compose'],
    iOS: ['ios', 'swiftui', 'uikit', 'xcode'],
    'React Native': ['react native', 'react-native'],
    Flutter: ['flutter', 'dart'],
  },
  Design: {
    Figma: ['figma', 'sketch', 'adobe xd'],
    'UX Design': ['ux', 'ux design', 'user experience', 'interaction design', 'wireframing', 'wireframes', 'prototyping'],
    'UI Design': ['ui design', 'visual design', 'design systems', 'design system'],
    'User Research': ['user research', 'usability testing', 'user interviews'],
    'Adobe Creative Suite': ['photoshop', 'illustrator', 'adobe creative suite', 'after effects', 'indesign'],
    Framer: ['framer', 'framer motion'],
    Webflow: ['webflow'],
    ProtoPie: ['protopie', 'principle', 'origami studio'],
    'Motion Design': ['motion design', 'micro-interactions', 'microinteractions', 'lottie', 'rive'],
    '3D Design': ['3d design', 'spline', 'blender', 'cinema 4d'],
    'Design Thinking': ['design thinking', 'design sprint', 'design sprints', 'journey mapping', 'user journey', 'personas'],
    'Information Architecture': ['information architecture', 'card sorting', 'tree testing', 'sitemap', 'user flows'],
    'Interaction Design': ['interaction patterns', 'interaction design patterns'],
    'Design Tokens': ['design tokens', 'tokens studio', 'style dictionary'],
    'Whiteboarding': ['miro', 'figjam', 'mural', 'whimsical'],
    'Branding': ['branding', 'brand identity', 'visual identity', 'logo design'],
    'Illustration': ['illustration', 'iconography', 'icon design'],
    'UX Writing': ['ux writing', 'microcopy', 'content design'],
    'Dashboard Design': ['dashboard design', 'data visualization', 'data visualisation', 'dataviz'],
  },
  'AI Tools': {
    Claude: ['claude', 'claude ai', 'anthropic claude', 'claude code'],
    ChatGPT: ['chatgpt', 'chat gpt', 'openai gpt'],
    Gemini: ['gemini', 'google gemini'],
    'GitHub Copilot': ['github copilot', 'copilot', 'microsoft copilot'],
    Cursor: ['cursor', 'cursor ai', 'cursor ide'],
    'Figma AI': ['figma ai', 'figma make'],
    'v0 / Lovable / Bolt': ['v0', 'v0.dev', 'lovable', 'bolt.new'],
    Midjourney: ['midjourney', 'dall-e', 'dalle', 'stable diffusion', 'firefly', 'adobe firefly'],
    Perplexity: ['perplexity', 'perplexity ai'],
    'Prompt Engineering': ['prompt engineering', 'prompt design', 'prompting'],
    'AI Agents': ['ai agents', 'agentic ai', 'agentic workflows', 'mcp', 'model context protocol'],
    'AI UX': ['ai ux', 'conversational design', 'conversational ux', 'chatbot design', 'voice ui'],
    'Notion AI': ['notion ai', 'notion'],
    'No-code Automation': ['zapier', 'make.com', 'n8n', 'no-code', 'low-code'],
  },
  'Product & Business': {
    'Product Management': ['product management', 'product manager', 'product strategy', 'roadmap', 'roadmapping', 'prd', 'prds'],
    Agile: ['agile', 'scrum', 'kanban', 'sprint planning', 'jira'],
    'Stakeholder Management': ['stakeholder management', 'stakeholders', 'cross-functional', 'cross functional'],
    'Project Management': ['project management', 'pmp', 'program management', 'project planning'],
    'Product Analytics': ['product analytics', 'mixpanel', 'amplitude', 'google analytics', 'ga4', 'funnel analysis', 'cohort analysis'],
    SEO: ['seo', 'search engine optimization', 'sem'],
    'Digital Marketing': ['digital marketing', 'performance marketing', 'google ads', 'meta ads', 'facebook ads', 'paid acquisition', 'growth marketing'],
    'Content Marketing': ['content marketing', 'copywriting', 'content strategy', 'content writing'],
    'Sales': ['sales', 'business development', 'b2b sales', 'saas sales', 'account management', 'lead generation', 'pipeline management'],
    CRM: ['crm', 'salesforce', 'hubspot', 'zoho crm'],
    'Customer Success': ['customer success', 'customer support', 'customer experience', 'client relationship'],
    'Financial Analysis': ['financial analysis', 'financial modeling', 'financial modelling', 'fp&a', 'budgeting', 'forecasting', 'valuation'],
    Accounting: ['accounting', 'gst', 'tally', 'bookkeeping', 'reconciliation', 'accounts payable', 'accounts receivable', 'ifrs', 'gaap'],
    Recruiting: ['talent acquisition', 'technical recruiting', 'full cycle recruiting', 'full-cycle recruiting', 'campus recruiting', 'hr', 'hr operations', 'hrbp'],
    Communication: ['communication skills', 'written communication', 'verbal communication', 'presentation skills'],
    Leadership: ['leadership', 'team lead', 'people management', 'mentoring', 'mentorship', 'team management'],
    Operations: ['operations', 'supply chain', 'logistics', 'procurement', 'vendor management'],
  },
  Security: {
    'Application Security': ['application security', 'appsec', 'owasp', 'secure coding', 'penetration testing', 'pentesting', 'vulnerability management'],
    'Cloud Security': ['cloud security', 'iam', 'zero trust', 'siem', 'soc'],
    Compliance: ['regulatory compliance', 'soc 2', 'soc2', 'iso 27001', 'pci dss', 'hipaa', 'sox compliance'],
    Cryptography: ['cryptography', 'encryption', 'pki', 'tls'],
    'Identity & Auth': ['oauth', 'oidc', 'saml', 'sso', 'authentication', 'identity management'],
  },
  Testing: {
    'Test Automation': ['test automation', 'automation testing', 'selenium', 'cypress', 'playwright', 'appium'],
    'Unit Testing': ['unit testing', 'unit tests', 'jest', 'junit', 'pytest', 'mocha', 'vitest', 'tdd'],
    'Manual Testing': ['manual testing', 'qa', 'quality assurance', 'test cases', 'regression testing'],
    'Performance Testing': ['performance testing', 'load testing', 'jmeter', 'k6', 'gatling'],
  },
  Enterprise: {
    SAP: ['sap', 'sap abap', 'abap', 'sap hana', 's/4hana', 's4hana', 'sap fico', 'sap mm', 'sap sd', 'sap btp'],
    ServiceNow: ['servicenow'],
    'Oracle ERP': ['oracle erp', 'oracle fusion', 'oracle ebs', 'netsuite'],
    Workday: ['workday'],
    'Microsoft Dynamics': ['dynamics 365', 'microsoft dynamics', 'power apps', 'power automate'],
  },
}

export interface Skill { name: string; category: SkillCategory }

// Short aliases that are also common English words: only count them in the right context
// (e.g. "go" only as part of the skill list in a resume, never inside job prose).
const AMBIGUOUS = new Set(['go', 'r', 'c', 'rest', 'ts', 'js', 'bi', 'ml', 'ux', 'qa', 'hr', 'soc', 'iam', 'sem', 'sap', 'pci', 'node', 'spring', 'express', 'swift', 'rust', 'git', 'crm', 'rag', 'sales', 'operations', 'analytics', 'monitoring', 'containers', 'stakeholders', 'kanban', 'scrum', 'roadmap', 'ios', 'lambda', 's3', 'ec2', 'dart', 'cursor', 'perplexity', 'lovable', 'notion', 'prompting', 'mcp', 'principle', 'tokens studio', 'firefly'])

export const SKILLS: Skill[] = []
const ALIAS = new Map<string, string>()
const AMBIG_ALIAS = new Map<string, string>()

export function norm(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9+#./&\- ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

for (const [cat, entries] of Object.entries(RAW) as [SkillCategory, Record<string, string[]>][]) {
  for (const [name, aliases] of Object.entries(entries)) {
    SKILLS.push({ name, category: cat })
    for (const a of [name.toLowerCase(), ...aliases]) {
      const n = norm(a)
      if (AMBIGUOUS.has(n)) AMBIG_ALIAS.set(n, name)
      else ALIAS.set(n, name)
    }
  }
}

/** Soft skills: shown on a resume, but too generic to score or to suggest as a gap. */
export const SOFT = new Set(['Communication', 'Leadership', 'Stakeholder Management'])

export const SKILL_BY_NAME = new Map(SKILLS.map((s) => [s.name, s]))

function tokens(text: string) {
  return norm(text)
    .split(' ')
    .map((t) => t.replace(/^[.\-/&]+|[.\-/&,]+$/g, ''))
    .filter(Boolean)
}

/** Finds skills in free text. `strict` skips short aliases that double as English words. */
export function extractSkills(text: string, strict = true): Set<string> {
  const toks = tokens(text)
  const found = new Set<string>()
  for (let i = 0; i < toks.length; i++) {
    for (let n = 3; n >= 1; n--) {
      if (i + n > toks.length) continue
      const g = toks.slice(i, i + n).join(' ')
      const hit = ALIAS.get(g) ?? (!strict ? AMBIG_ALIAS.get(g) : undefined)
      if (hit) found.add(hit)
    }
  }
  // Context-sensitive ambiguous aliases that are safe when written in a stack-style list.
  if (strict) {
    const lower = ' ' + norm(text) + ' '
    const ctx: [RegExp, string][] = [
      [/\b(golang|go programming|go \(golang\)|in go\b|go, |, go\b|go developer|go engineer)/, 'Go'],
      [/\b(node\.js|nodejs)\b/, 'Node.js'],
      [/\bspring boot\b/, 'Spring'],
      [/\b(git|github|gitlab)\b/, 'Git'],
      [/\b(aws lambda|amazon s3|aws ec2)\b/, 'AWS'],
      [/\bmachine learning\b|\bml engineer|\bml models?\b|\bml\/ai|\bai\/ml\b/, 'Machine Learning'],
      [/\bux designer|\bux research|\bui\/ux\b|\bux\/ui\b/, 'UX Design'],
      [/\bqa engineer|\bqa automation|\bqa analyst/, 'Manual Testing'],
      [/\bsap (abap|hana|fico|mm|sd|btp|s\/4|basis|successfactors|ariba)/, 'SAP'],
      [/\bios (developer|engineer|app|development)/, 'iOS'],
      [/\b(salesforce|hubspot|crm)\b/, 'CRM'],
      [/\bkanban\b|\bscrum\b/, 'Agile'],
      [/\brest(ful)? api/, 'REST APIs'],
      [/\brust\b(?! belt)/, 'Rust'],
      [/\bswift(ui)?\b/, 'Swift'],
      [/\bpower bi\b|\bbi tools?\b|\bbi developer|\bbi analyst/, 'Power BI'],
    ]
    for (const [re, name] of ctx) if (re.test(lower)) found.add(name)
    if (found.has('Power BI') && !/power bi|powerbi/.test(lower)) {
      found.delete('Power BI')
      found.add('Data Analysis')
    }
  }
  return found
}

export function searchSkills(q: string, exclude: string[] = []) {
  const n = norm(q)
  if (!n) return []
  const ex = new Set(exclude)
  // Match the name first, then other names it goes by ("claude code" finds Claude).
  const hits = new Set(SKILLS.filter((s) => s.name.toLowerCase().includes(n)).map((s) => s.name))
  for (const m of [ALIAS, AMBIG_ALIAS]) for (const [a, name] of m) if (a.includes(n)) hits.add(name)
  return [...hits].filter((x) => !ex.has(x)).slice(0, 8).map((x) => SKILL_BY_NAME.get(x)!)
}

// Role families power "role alignment": a job and a resume share a family when their titles do.
export const ROLE_FAMILIES: Record<string, string[]> = {
  'Software Engineering': ['software engineer', 'software developer', 'sde', 'developer', 'programmer', 'backend', 'back end', 'frontend', 'front end', 'full stack', 'fullstack', 'web developer', 'engineer', 'member of technical staff', 'mts'],
  'Data & Analytics': ['data analyst', 'business analyst', 'analytics', 'bi analyst', 'bi developer', 'data scientist', 'analyst', 'insights', 'reporting'],
  'Data Engineering': ['data engineer', 'analytics engineer', 'etl', 'data platform', 'big data'],
  'ML & AI': ['machine learning', 'ml engineer', 'ai engineer', 'applied scientist', 'research scientist', 'data scientist', 'nlp', 'computer vision', 'llm'],
  'DevOps & Cloud': ['devops', 'sre', 'site reliability', 'platform engineer', 'cloud engineer', 'infrastructure', 'systems engineer', 'network engineer'],
  Mobile: ['android', 'ios', 'mobile', 'flutter', 'react native'],
  'QA & Testing': ['qa', 'quality', 'test', 'sdet', 'automation engineer'],
  Security: ['security', 'appsec', 'soc analyst', 'penetration', 'threat', 'grc'],
  // Bare 'ui' and 'researcher' pulled in UI engineers and threat researchers, so only design-specific words count.
  Design: ['designer', 'ux', 'ui/ux', 'ui ux', 'product design', 'visual design', 'interaction design', 'ux researcher', 'user researcher', 'design researcher', 'design lead', 'head of design', 'design manager'],
  Product: ['product manager', 'product owner', 'pm', 'product lead', 'group product', 'program manager', 'technical program'],
  Marketing: ['marketing', 'growth', 'seo', 'content', 'brand', 'social media', 'demand generation', 'communications'],
  Sales: ['sales', 'account executive', 'business development', 'bdr', 'sdr', 'account manager', 'partnerships', 'solutions consultant', 'pre-sales', 'presales'],
  'Customer Success': ['customer success', 'customer support', 'support engineer', 'technical support', 'customer experience', 'implementation'],
  Finance: ['finance', 'accountant', 'accounting', 'fp&a', 'controller', 'tax', 'audit', 'treasury', 'payroll'],
  'People & HR': ['recruiter', 'talent', 'hr', 'people', 'human resources'],
  Operations: ['operations', 'supply chain', 'logistics', 'procurement', 'strategy', 'business operations'],
  'SAP & ERP': ['sap', 'erp', 'abap', 'functional consultant', 'oracle', 'servicenow', 'workday'],
}

export function roleFamilies(title: string): string[] {
  const t = ' ' + norm(title) + ' '
  const out: string[] = []
  for (const [fam, keys] of Object.entries(ROLE_FAMILIES)) {
    if (keys.some((k) => t.includes(' ' + k + ' ') || t.includes(' ' + k + 's ') || t.includes(' ' + k))) out.push(fam)
  }
  // "Engineer" alone is too generic when a more specific family matched.
  if (out.length > 1 && out.includes('Software Engineering') && !/software|developer|backend|frontend|full ?stack|sde|web/.test(t)) {
    return out.filter((f) => f !== 'Software Engineering')
  }
  return out
}

export const SENIORITY = ['Intern', 'Entry', 'Mid', 'Senior', 'Lead', 'Manager'] as const
export type Seniority = (typeof SENIORITY)[number]

export function seniorityOf(title: string): Seniority {
  const t = norm(title)
  if (/\b(intern|internship|trainee|apprentice)\b/.test(t)) return 'Intern'
  if (/\b(head|director|vp|vice president|chief|manager|mgr)\b/.test(t) && !/product manager|account manager|program manager|project manager/.test(t)) return 'Manager'
  if (/\b(principal|staff|lead|architect|distinguished)\b/.test(t)) return 'Lead'
  if (/\b(senior|sr|sr\.|iii|iv|l5|l6|sde 3|sde iii|sde-3)\b/.test(t)) return 'Senior'
  if (/\b(junior|jr|associate|graduate|new grad|entry|fresher|i|l3|sde 1|sde-1|sde i)\b/.test(t)) return 'Entry'
  return 'Mid'
}

/** Every skill we know, grouped for browsing. */
export const SKILLS_BY_CATEGORY = SKILLS.reduce((m, s) => m.set(s.category, [...(m.get(s.category) || []), s.name]), new Map<SkillCategory, string[]>())
