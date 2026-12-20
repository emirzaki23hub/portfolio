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
      id: "adgi",
      title: "ADGI",
      description: "Asosiasi Desainer Grafis Indonesia official website — company profile and organizational site.",
      image: "adgi.webp",
      tech: ["React.js", "Next.js", "Tailwind CSS"],
      category: "Frontend",
      liveUrl: "https://www.adgi.or.id/",
      featured: true,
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
    },
    {
      id: "solbuss",
      title: "SOLBUSS",
      image: "solbuss.webp",
      tech: ["React.js", "React Native", "Next.js"],
      category: "Frontend",
      featured: false,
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
