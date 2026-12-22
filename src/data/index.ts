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
    },
    {
      id: "solbuss",
      title: "SOLBUSS",
      image: "solbuss.webp",
      tech: ["React.js", "React Native", "Next.js"],
      category: "Frontend",
      featured: false,
      kind: "side",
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
};
