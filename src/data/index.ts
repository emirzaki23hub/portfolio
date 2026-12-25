export type ProjectCategory = 'Frontend' | 'Fullstack' | 'Creative';

export interface Project {
  /** URL slug, used for /work/[slug]/ */
  id: string;
  title: string;
  /** One line under the title; a project without one shows just its stack */
  description?: string;
  longDescription?: string;
  /** Remote URL (Strapi/MinIO) or a file name in src/assets/projects/ */
  image?: string;
  tech: string[];
  category: ProjectCategory;
  year?: string;
  role?: string;
  liveUrl?: string;
  githubUrl?: string;
  featured: boolean;
  /** client work done at an employer, or a side project (the default) */
  kind?: "client" | "side";
  /** for client work: where it was built, credited on the case study */
  builtAt?: string;
  team?: string;
  /** the button text for liveUrl, when it is not the live site (an archived version) */
  liveLabel?: string;
  /** how the CV (/cv/ and /cv.pdf) tells it, where that differs from the site; false leaves it out */
  cv?: CvEntry | false;
}

/**
 * One entry of the CV. Every field is optional: what is missing comes from the
 * site's own data (title, description, year, team, tech, liveUrl), so a project
 * added once is on the site and in the CV.
 */
export interface CvEntry {
  title?: string;
  /** the line under the title: what it is */
  context?: string;
  period?: string;
  team?: string;
  /** anything else for that line (who designed it, and so on) */
  note?: string;
  bullets?: string[];
  tech?: string[];
  /** a link for the title; false for none */
  url?: string | false;
}

export interface Skill {
  name: string;
  category: 'Frontend' | 'Backend' | 'Infra' | 'Design & Tools' | 'Core Concepts';
  /** 1-5; omitted when the source has no level */
  level?: number;
  iconName?: string;
}

export interface Experience {
  role: string;
  company: string;
  location: string;
  period: string;
  description: string[];
  companyUrl?: string;
  /** the CV's own wording for this job */
  cv?: { role?: string; location?: string; type?: string; period?: string; bullets?: string[]; tech?: string[] };
}

export interface Education {
  degree: string;
  institution: string;
  location?: string;
  period: string;
  details?: string;
}

export const portfolioData = {
  personalInfo: {
    name: "Muhammad Emirzaki",
    title: "Full-Stack Developer",
    subtitle: "Full-stack developer with a strong front-end foundation: web applications with React, Next.js and TypeScript, and back-end services with Node.js, Python, Go and PHP.",
    location: "Jakarta, Indonesia",
    email: "emirzakimuhammad@gmail.com",
    phone: "+62 878-8944-5946",
    whatsapp: "https://wa.me/6287889445946",
    github: "https://github.com/emirzaki23hub",
    linkedin: "https://linkedin.com/in/muhammad-emirzaki-a9229721b",
    bio: "Full-stack developer with a strong front-end foundation: web applications with React, Next.js and TypeScript, and back-end services with Node.js, Python, Go and PHP. Currently at PT Multi Bit Group Asia.",
    detailedBio: "Full-stack developer with a strong front-end foundation: web applications with React, Next.js and TypeScript, and back-end services with Node.js, Python, Go and PHP. Currently at PT Multi Bit Group Asia. Passionate about creating clean, performant, and accessible web applications with modern technologies.",
  },
  projects: [
    {
      id: "mitsubishi-motors-indonesia",
      title: "Mitsubishi Motors Indonesia",
      description: "The official brand website, moved from a PHP front end to Next.js on top of the existing PHP back end.",
      longDescription: "I worked on the official website of Mitsubishi Motors Indonesia as part of the web team at PT Multi Bit Group Asia.\n\nThe front end moved from a PHP-based structure to Next.js (App Router), still talking to the existing PHP back end. After the move I handled maintenance, bug fixing, SEO and a responsive UI that holds up across browsers.",
      image: "mitsubishi.webp",
      tech: ["Next.js", "Mantine", "Framer Motion", "SWR"],
      category: "Frontend",
      year: "2024–2025",
      role: "Front-end developer",
      liveUrl: "https://www.mitsubishi-motors.co.id/",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers",
      cv: {
        context: "Official brand website",
        period: "October 2024 – June 2025",
        team: "Team of 4",
        bullets: ["Migrated the front end from a PHP-based structure to Next.js, integrated with the existing PHP back end.", "Handled maintenance, bug fixing, SEO, and responsive cross-browser UI."],
        tech: ["Next.js (App Router)", "Mantine", "Framer Motion", "SWR"],
      },
    },
    {
      id: "owiu-design",
      title: "OWIU Design",
      description: "Website for a Los Angeles architecture studio: WordPress content and Shopify commerce in one Next.js site.",
      longDescription: "I developed the new OWIU Design website, launched in 2025, built at PT Multi Bit Group Asia from a design by Studio 8585.\n\nThe studio's projects come from WordPress and its shop from Shopify, both through their APIs, in a single Next.js site. The pages are heavy with photography, so a lot of the work went into keeping them quick and smooth on every device.",
      image: "owiu-design.webp",
      tech: ["Next.js", "WordPress", "Shopify", "Framer"],
      category: "Frontend",
      year: "2024–2025",
      role: "Front-end developer",
      liveUrl: "https://www.owiu-design.com/",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers, design by Studio 8585",
      cv: {
        title: "OWIU Design & OWIU Goods",
        context: "Design studio platform and handmade goods store",
        period: "August 2023 – June 2025",
        team: "Team of 4",
        bullets: ["Developed the new OWIU Design website, launched in 2025.", "Unified WordPress content and Shopify commerce through their APIs in one Next.js site.", "Maintained and added features to the OWIU Goods Shopify store, with a focus on SEO and responsiveness."],
        tech: ["Next.js", "WordPress", "Shopify", "Shopify Hydrogen", "Framer"],
      },
    },
    {
      id: "inflexion-builds",
      title: "Inflexion Builds",
      description: "Company profile for a Los Angeles design-build firm, the building arm of OWIU Design.",
      longDescription: "I developed and launched the new Inflexion Builds website in 2025, built at PT Multi Bit Group Asia. Inflexion is the licensed contractor and design-build team of OWIU Design, so its site sits next to the studio's in spirit: big photography, quiet type.\n\nThe content comes from WordPress through its API into a Next.js front end.",
      image: "inflexion-builds.webp",
      tech: ["Next.js", "WordPress API", "Framer"],
      category: "Frontend",
      year: "2024–2025",
      role: "Front-end developer",
      liveUrl: "https://www.inflexion-builds.com/",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers",
      cv: {
        context: "Company profile for a Los Angeles design-build firm",
        period: "July 2024 – June 2025",
        team: "Team of 4",
        bullets: ["Developed and launched the new website design in 2025."],
        tech: ["Next.js", "WordPress API", "Framer"],
      },
    },
    {
      id: "hers-protex",
      title: "Hers Protex",
      description: "A brand website for a feminine care line, with a menstrual cycle calendar for girls having their first period.",
      longDescription: "A revamp of the Hers Protex website, built at PT Multi Bit Group Asia for a Gen Z and Gen Alpha audience: a softer, women-oriented interface, a menstrual cycle calendar, and a chat that answers questions about a first period.\n\nThe brand has since replaced this site with a page on its parent company's website, so it is no longer live.",
      tech: ["Next.js", "WordPress API", "Framer"],
      category: "Frontend",
      year: "2024–2025",
      role: "Front-end developer",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers",
      cv: {
        title: "Hersprotex",
        context: "Women's health and hygiene website",
        period: "June 2024 – April 2025",
        team: "Team of 4",
        bullets: ["Revamped the website with a women-oriented UI and integrated a menstrual cycle calculator."],
        tech: ["Next.js", "WordPress API", "Framer"],
      },
    },
    {
      id: "level-7",
      title: "Level 7",
      description: "Website for an event organiser, with interactive touches that never get in the way of the information.",
      longDescription: "The website of Level 7 (Level Tujuh), an event organiser, built at PT Multi Bit Group Asia from a design by 7per8.\n\nThe brief was to bring in interactive elements while keeping the information clear, so the site feels like the company's events and still answers the practical questions quickly.",
      image: "level-7.webp",
      tech: ["Next.js"],
      category: "Frontend",
      year: "2024",
      role: "Front-end developer",
      liveUrl: "https://www.leveltujuh.co.id/",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers, design by 7per8",
      cv: {
        context: "Event organiser website",
        period: "2024",
        team: "",
        note: "Design by 7per8",
        bullets: ["Built the website from the agency's design, with interactive elements that keep the event information clear."],
      },
    },
    {
      id: "wardah-skin-science-academy",
      title: "Wardah Skin Science Academy",
      description: "Volume 1 of Wardah's academy for skincare creators: learn, collect points, graduate, win a trip to Japan.",
      longDescription: "The first volume of Wardah Skin Science Academy, built at PT Multi Bit Group Asia: a programme that invites content creators to become \"skintellectual creators\". They learn about skincare, collect points as they go, graduate, and compete for rewards, with a beauty experience in Japan as the top prize.\n\nThe academy is now in its second volume, on a newer website. The link below opens volume 1 as the Internet Archive saved it in November 2024.",
      image: "wardah-ssa.webp",
      tech: ["Next.js"],
      category: "Frontend",
      year: "2024",
      role: "Front-end developer",
      liveUrl: "https://web.archive.org/web/20241106180957/https://skinscienceacademy.wardahbeauty.com/",
      liveLabel: "See volume 1 (archived)",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      cv: {
        title: "Wardah Skin Science Academy (Volume 1)",
        context: "Learning and rewards programme for skincare content creators",
        period: "2024",
        bullets: ["Built the volume 1 website, where creators learn about skincare, collect points, graduate and compete for rewards."],
      },
    },
    {
      id: "detik-detik-berkahf",
      title: "Detik-Detik BerKahf",
      description: "The Ramadan campaign microsite of Kahf, built as a web app that brings people back day after day.",
      longDescription: "The hub of a Ramadan campaign for Kahf, built at PT Multi Bit Group Asia: a microsite made as a web app, easy to reach and ready for a crowd, with reasons to come back every day of the month.\n\nThe campaign has ended and the microsite is no longer online.",
      tech: [],
      category: "Frontend",
      year: "2024",
      role: "Front-end developer",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      cv: {
        context: "Ramadan campaign microsite for Kahf",
        period: "2024",
        bullets: ["Built the campaign microsite as a web app, with daily reasons for visitors to come back during Ramadan."],
      },
    },
    {
      id: "owiu-goods",
      title: "OWIU Goods",
      description: "Shopify store for handmade ceramics, where the journey through the site is part of the product.",
      longDescription: "The online store of OWIU Goods, a maker of handmade ceramics, built and then maintained at PT Multi Bit Group Asia.\n\nOn Shopify, I kept adding features and looked after search visibility and a responsive layout, so the store stays calm and easy to shop on a phone.",
      image: "owiu-goods.webp",
      tech: ["Shopify", "Liquid"],
      category: "Frontend",
      year: "2023–2025",
      role: "Front-end developer",
      liveUrl: "https://owiu-goods.com/",
      featured: true,
      kind: "client",
      builtAt: "PT Multi Bit Group Asia",
      team: "4 developers",
      cv: false,
    },
    {
      id: "adgi",
      title: "ADGI",
      description: "Asosiasi Desainer Grafis Indonesia official website — company profile and organizational site.",
      image: "adgi.webp",
      tech: ["React.js", "Next.js", "Tailwind CSS"],
      category: "Frontend",
      liveUrl: "https://www.adgi.or.id/",
      featured: true,
      kind: "side",
      cv: false,
    },
    {
      id: "umb-pmb",
      title: "UMB PMB",
      description: "Admissions portal for Universitas Mercu Buana — student registration and information system.",
      image: "umb.webp",
      tech: ["React.js", "Next.js", "Ant Design"],
      category: "Frontend",
      liveUrl: "https://semercu.mercubuana.ac.id/",
      featured: true,
      kind: "side",
      cv: {
        title: "New Student Admission CMS (UMB PMB)",
        context: "Side project",
        period: "July 2024 – September 2024",
        team: "Team of 6",
        bullets: ["Developed a CMS for a private university's admission data entry, application tracking and applicant communication."],
        tech: ["Next.js", "Postman"],
        url: false,
      },
    },
    {
      id: "petrotekno",
      title: "Petrotekno",
      description: "Multi-tenant Learning Management System (LMS) platform.",
      image: "petro.webp",
      tech: ["React.js", "Next.js", "Tailwind CSS", "PostgreSQL"],
      category: "Frontend",
      liveUrl: "https://lms.petroteknoapp.com/",
      featured: true,
      kind: "side",
      cv: {
        title: "Multi-Tenant Learning Management System (Petrotekno)",
        context: "Side project",
        period: "July 2024 – September 2024",
        team: "Team of 6",
        bullets: ["Built course management, user roles, content delivery and progress tracking for multiple organizations."],
        tech: ["Next.js", "Postman"],
        url: false,
      },
    },
    {
      id: "solbuss",
      title: "SOLBUSS",
      image: "solbuss.webp",
      tech: ["React.js", "React Native", "Next.js"],
      category: "Frontend",
      featured: false,
      kind: "side",
      cv: false,
    },
  ] as Project[],
  skills: [
    { name: "React.js", category: "Frontend", level: 5 },
    { name: "Next.js", category: "Frontend", level: 4 },
    { name: "React Native", category: "Frontend", level: 4 },
    { name: "TypeScript", category: "Frontend", level: 4 },
    { name: "Tailwind CSS", category: "Frontend", level: 5 },
    { name: "Ant Design", category: "Frontend", level: 4 },
    { name: "Bootstrap", category: "Frontend", level: 5 },
    { name: "Remix", category: "Frontend", level: 3 },
    { name: "JavaScript (ES6+)", category: "Frontend", level: 5 },
    { name: "CCTV streams (RTSP)", category: "Frontend", level: 2 },
    { name: "RESTful APIs", category: "Backend", level: 4 },
    { name: "Node.js", category: "Backend", level: 3 },
    { name: "PostgreSQL", category: "Backend", level: 3 },
    { name: "MySQL", category: "Backend", level: 3 },
    { name: "SQLite", category: "Backend", level: 3 },
    { name: "Python", category: "Backend", level: 3 },
    { name: "Go", category: "Backend", level: 3 },
    { name: "PHP (Laravel)", category: "Backend", level: 2 },
    { name: "SSO", category: "Backend" },
    { name: "Nginx", category: "Infra", level: 2 },
    { name: "Cloudflare", category: "Infra", level: 2 },
    { name: "Git & GitHub", category: "Design & Tools", level: 5 },
    { name: "Figma", category: "Design & Tools", level: 4 },
    { name: "Responsive Design", category: "Core Concepts", level: 5 },
    { name: "Web Performance", category: "Core Concepts", level: 4 },
  ] as Skill[],
  experiences: [
    {
      role: "Full-Stack Developer",
      company: "PT Multi Bit Group Asia",
      location: "Jakarta, Indonesia",
      period: "May 2023 – Present",
      description: [
        "Developing public websites, landing pages and internal portals, including one for Power BI dashboards.",
        "Building Go and PostgreSQL APIs with roles and audit trails, plus features in Laravel, Node.js and Python.",
        "Optimizing performance, accessibility, and SEO across web properties.",
        "Implementing animations and interactive elements to increase user engagement.",
      ],
      cv: {
        role: "Full-Stack Developer (hired as Front-End Developer)",
        location: "South Jakarta",
        type: "Contract",
        period: "May 2023 – Present",
        bullets: ["Develop and revamp company and public-facing websites, microsites and landing pages.", "Develop back-end services in Node.js, Python, Go and PHP alongside front-end work.", "Optimize page speed, accessibility and SEO; maintain and enhance existing features.", "Implement animations and interactions to increase user engagement.", "Collaborate with UI/UX and back-end teams to deliver a consistent user experience."],
      },
    },
    {
      role: "Front-End Engineer",
      company: "iSeller",
      location: "Jakarta, Indonesia",
      period: "Sep 2022 – Mar 2023",
      description: [
        "Assisted in developing and maintaining websites, admin websites, website templates, and custom themes.",
        "Implemented responsive designs and ensured cross-browser compatibility.",
        "Contributed to code reviews and maintained code quality standards.",
      ],
      companyUrl: "https://www.isellercommerce.com/",
      cv: {
        location: "North Jakarta",
        type: "Full-time",
        period: "September 2022 – March 2023",
        bullets: ["Assisted in revamping and maintaining the iSeller e-commerce website, part of a Point-of-Sale platform.", "Developed and maintained standard and custom website templates for the iSeller admin panel."],
        tech: ["JavaScript", "jQuery", "RivetJS", "SCSS", "ASP.NET"],
      },
    },
    {
      role: "Front-End Developer (Internship)",
      company: "Adala.id",
      location: "Jakarta, Indonesia",
      period: "Apr 2022 – Aug 2022",
      description: [
        "Contributed to a Warehouse Management System — web app in React.js.",
        "Developed Android app in React Native for scanner sync features.",
        "Collaborated with the team to deliver features on schedule.",
      ],
      cv: {
        role: "Front-End Developer Intern",
        location: "East Jakarta",
        type: "Internship",
        period: "April 2022 – August 2022",
        bullets: ["Built the web application of a Warehouse Management System with React.js.", "Contributed to the React Native Android app, focusing on scanner synchronization.", "Helped integrate web and mobile data flows and shipped app releases using Fastlane."],
        tech: ["React.js", "React Native", "Fastlane", "Postman"],
      },
    },
  ] as Experience[],
  education: [
    {
      degree: "Bachelor's Degree in Informatics and Computer Engineering Education",
      institution: "Universitas Negeri Jakarta (UNJ)",
      period: "2017 – 2021",
      details: "GPA: 3.46/4.00",
    },
  ] as Education[],
  /** what only the CV says (src/lib/cv.ts); the rest of it comes from the data above */
  cv: {
    headline: "Full-Stack Developer | React · Next.js · TypeScript · Node.js · Python · Go · PHP",
    summary:
      "Full-Stack Developer with a strong front-end foundation and professional experience since 2022. Builds web applications with React, Next.js and TypeScript, and back-end services with Node.js, Python, Go and PHP. Has worked on government immigration platforms, an automotive brand website, beauty and lifestyle brand campaigns, e-commerce and Point-of-Sale products, with attention to performance, accessibility, SEO and secure authentication flows.",
    skills: [
      { label: "Front-End", items: ["React.js", "Next.js (App Router)", "TypeScript", "JavaScript", "React Native", "Remix", "Tailwind CSS", "SCSS/SASS", "HTML", "CSS", "Mantine", "Ant Design", "Bootstrap", "Framer Motion", "SWR", "Leaflet"] },
      { label: "Back-End", items: ["Node.js", "Python", "Go (Golang)", "PHP", "REST API"] },
      { label: "Database & Auth", items: ["PostgreSQL", "OIDC", "SAML", "SSO"] },
      { label: "Search", items: ["Fuzzy, phonetic (homophone) and synonym matching"] },
      { label: "CMS & E-Commerce", items: ["WordPress (headless / API)", "Shopify", "Shopify Hydrogen", "Liquid", "Framer"] },
      { label: "Tools", items: ["Git", "GitLab", "Bitbucket", "Postman", "pgAdmin", "Fastlane", "Azure", "Jira", "Asana", "Trello"] },
    ],
    /** projects only in the CV (government and private work), before the site's projects */
    projects: [
      { title: "Imigrasi SSO", url: "https://sso.imigrasi.go.id/", context: "Government single sign-on", period: "June 2025 – Present", team: "Team of 4", bullets: ["Customized an open-source foundation to support secure integration with 10+ internal systems via OIDC and SAML.", "Built self-registration and user role update features.", "Refactored critical authentication UI, improving performance, accessibility and cross-browser compatibility."], tech: ["React.js", "Go", "PostgreSQL", "REST API"] },
      { title: "Imigrasi APOA", url: "https://apoa.imigrasi.go.id/en", context: "Foreigner surveillance and reporting system, Directorate General of Immigration", period: "June 2025 – Present", team: "Team of 4", bullets: ["Optimized front-end performance and refactored UI components on critical user flows.", "Develop and maintain features based on user needs."], tech: ["Next.js (App Router)", "Leaflet", "PHP"] },
      { title: "Imigrasi SDUWHV", url: "https://sduwhv.imigrasi.go.id/", context: "Indonesian working holiday visa website", period: "September 2024 – Present", team: "Team of 4", bullets: ["Built the front end for high-demand quota registration, including a queuing system.", "Implemented a modern UI from design specifications."], tech: ["Next.js", "WordPress API", "Framer"] },
      { title: "Multi-Tenant CMS for Immigration Offices", context: "Platform for Indonesian immigration offices, also being productized for other clients", bullets: ["Building a multi-tenant CMS with separate admin and public site apps and a shared Zod block schema.", "Designed for a separate database per client and standalone deployment, to meet security and handover needs."], tech: ["React", "Vite", "TypeScript", "Zod", "Zustand", "shadcn/ui", "dnd-kit"] },
      { title: "Internal Data Management & Search Platform", context: "Private project", note: "Role: Full-Stack Developer", bullets: ["Developed full-stack CRUD modules for managing records across internal applications.", "Built a search engine with fuzzy, phonetic (homophone) and synonym matching to find records despite spelling variations.", "Improved server-side input validation and front-end build performance."], tech: ["React.js", "Vite", "Ant Design", "Node.js", "Python"] },
      { title: "Enterprise Business Dashboard", context: "Private project", bullets: ["Developed a business dashboard and strengthened its web security configuration."], tech: ["Next.js (App Router)"] },
    ] as CvEntry[],
    certifications: [{ name: "React and React Native Basics", issuer: "Hacktiv8 Indonesia", date: "December 2021" }],
  },
};
