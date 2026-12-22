import "../src/config/env.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import Course from "../src/models/Course.js";
import Enrollment from "../src/models/Enrollment.js";
import {
  Announcement,
  Discussion,
  LessonBookmark,
  LessonNote,
  Quiz,
  QuizAttempt,
} from "../src/models/Learning.js";
import User from "../src/models/User.js";

const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim();
const usersToSeed = [
  { key: "admin", name: "Academia Admin", email: "admin@academia.local", role: "admin" },
  { key: "teacher", name: "Amina Karimova", email: "teacher@academia.local", role: "teacher" },
  { key: "studentOne", name: "Jasur Aliyev", email: "student1@academia.local", role: "student" },
  { key: "studentTwo", name: "Madina Rasulova", email: "student2@academia.local", role: "student" },
];

const lessonContent = (title, videoUrl) => ({
  title,
  description: `Learn the core ideas behind ${title.toLowerCase()}.`,
  durationMinutes: 18,
  videoUrl,
  content: `${title}\n\nThis lesson introduces practical concepts and a guided example.`,
  learningObjectives: [`Explain the key ideas in ${title.toLowerCase()}.`],
  practiceInstructions: `Create a small practice exercise using the ideas from ${title.toLowerCase()}.`,
  takeaways: ["Break the task into small steps.", "Test your work before moving on."],
  resources: [{
    name: "MDN Web Docs",
    description: "A reference for further study.",
    type: "documentation",
    url: "https://developer.mozilla.org/",
  }],
  status: "published",
});

const courseBlueprints = [
  {
    _id: "64c200000000000000000001",
    title: "Web Development Foundations",
    description: "Build a foundation in HTML, CSS, and accessible web layouts.",
    category: "Web Development",
    difficulty: "beginner",
    learningObjectives: ["Create accessible page structure", "Style responsive layouts"],
    curriculum: [
      {
        _id: "64c210000000000000000001",
        title: "Structure and Style",
        description: "Start with page structure and visual presentation.",
        lessons: [
          { _id: "64c211000000000000000001", ...lessonContent("Semantic HTML", "https://www.youtube.com/watch?v=UB1O30fR-EE") },
          { _id: "64c211000000000000000002", ...lessonContent("Responsive CSS", "https://vimeo.com/76979871") },
        ],
      },
      {
        _id: "64c210000000000000000002",
        title: "Practical Web Patterns",
        description: "Apply reusable patterns to a small project.",
        lessons: [
          { _id: "64c211000000000000000003", ...lessonContent("Accessible Navigation", "https://developer.mozilla.org/en-US/docs/Web/Accessibility") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000002",
    title: "Data Literacy with Python",
    description: "Learn to explore, summarize, and communicate small datasets.",
    category: "Data and Digital Skills",
    difficulty: "intermediate",
    learningObjectives: ["Inspect tabular data", "Summarize findings clearly"],
    curriculum: [
      {
        _id: "64c220000000000000000001",
        title: "Working with Data",
        lessons: [
          { _id: "64c221000000000000000001", ...lessonContent("Reading a Dataset", "https://www.youtube.com/watch?v=rfscVS0vtbw") },
          { _id: "64c221000000000000000002", ...lessonContent("Descriptive Statistics", "https://example.com/statistics.mp4") },
        ],
      },
      {
        _id: "64c220000000000000000002",
        title: "Sharing Insights",
        lessons: [
          { _id: "64c221000000000000000003", ...lessonContent("Clear Data Stories", "https://example.com/data-story.webm") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000003",
    title: "Design Thinking Essentials",
    description: "Practice user-centered problem framing and prototyping.",
    category: "Design",
    difficulty: "beginner",
    learningObjectives: ["Frame a user need", "Prototype and reflect"],
    curriculum: [
      {
        _id: "64c230000000000000000001",
        title: "Understand the Problem",
        lessons: [
          { _id: "64c231000000000000000001", ...lessonContent("User Interviews", "https://www.youtube.com/watch?v=Q2bZ8_4dGFM") },
          { _id: "64c231000000000000000002", ...lessonContent("Problem Statements", "https://example.com/design-thinking") },
        ],
      },
      {
        _id: "64c230000000000000000002",
        title: "Prototype and Learn",
        lessons: [
          { _id: "64c231000000000000000003", ...lessonContent("Rapid Prototyping", "https://example.com/prototype.mp4") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000004",
    title: "HTML5 & Semantic Web Mastery",
    description: "Master modern HTML5 from scratch: document structure, semantic elements, forms, media, and accessibility.",
    category: "Web Development",
    difficulty: "beginner",
    coverImage: "/uploads/course-covers/html-course-cover.jpg",
    learningObjectives: [
      "Structure web pages using semantic HTML5 elements",
      "Build accessible forms, tables, and navigation landmarks",
      "Embed images, audio, and video with proper fallbacks",
    ],
    curriculum: [
      {
        _id: "64c240000000000000000001",
        title: "HTML5 Core Structure",
        description: "Learn the anatomy of an HTML5 document and essential tags.",
        lessons: [
          {
            _id: "64c241000000000000000001",
            ...lessonContent("HTML Document Anatomy & Tags", "https://www.youtube.com/watch?v=kUMe1FH4CHE"),
          },
          {
            _id: "64c241000000000000000002",
            ...lessonContent("Semantic Elements & Landmarks", "https://www.youtube.com/watch?v=bWPMSSsVdPk"),
          },
        ],
      },
      {
        _id: "64c240000000000000000002",
        title: "Forms, Media & Accessibility",
        description: "Create interactive forms and accessible multimedia pages.",
        lessons: [
          {
            _id: "64c241000000000000000003",
            ...lessonContent("HTML5 Forms & Native Validation", "https://www.youtube.com/watch?v=fNcJuPIZ2WE"),
          },
          {
            _id: "64c241000000000000000004",
            ...lessonContent("Images, Audio, Video & ARIA Basics", "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content"),
          },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000005",
    title: "UI/UX Design & Interactive Prototyping in Figma",
    description: "Visual communication, digital interfaces, and portfolio-ready UI/UX projects.",
    category: "Design & Creativity",
    difficulty: "intermediate",
    learningObjectives: [
      "Apply 8px spacing grids and typographic hierarchy",
      "Build reusable Figma component libraries with variants",
      "Deliver interactive prototypes and portfolio case studies",
    ],
    curriculum: [
      {
        _id: "64c250000000000000000001",
        title: "Visual Hierarchy & Design Systems",
        description: "Establish typography, color, and grid foundations.",
        lessons: [
          { _id: "64c251000000000000000001", ...lessonContent("Typography, Spacing & Grid Systems", "https://www.youtube.com/watch?v=9ElrcGZ_qRE") },
          { _id: "64c251000000000000000002", ...lessonContent("Color Contrast & Accessible UI", "https://www.youtube.com/watch?v=3z7m2tV8Y6c") },
        ],
      },
      {
        _id: "64c250000000000000000002",
        title: "Component Libraries & Variants",
        description: "Scale your UI with reusable components.",
        lessons: [
          { _id: "64c251000000000000000003", ...lessonContent("Figma Components & Variants", "https://www.youtube.com/watch?v=k74IrUNaJVk") },
          { _id: "64c251000000000000000004", ...lessonContent("Auto Layout & Responsive Frames", "https://www.youtube.com/watch?v=TyaGpGDFczw") },
        ],
      },
      {
        _id: "64c250000000000000000003",
        title: "Prototyping & Portfolio Case Studies",
        description: "Turn designs into interactive flows and case studies.",
        lessons: [
          { _id: "64c251000000000000000005", ...lessonContent("Interactive Flows & Micro-interactions", "https://www.youtube.com/watch?v=6Id4INzfsYA") },
          { _id: "64c251000000000000000006", ...lessonContent("Structuring a Portfolio Case Study", "https://www.youtube.com/watch?v=5211346968") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000006",
    title: "Applied Calculus & Physics Foundations",
    description: "Core STEM concepts, formulas, and real-world problem-solving.",
    category: "Science & Math",
    difficulty: "beginner",
    learningObjectives: [
      "Understand derivatives as instantaneous rates of change",
      "Solve kinematics and energy conservation problems",
      "Apply integrals to area and accumulation problems",
    ],
    curriculum: [
      {
        _id: "64c260000000000000000001",
        title: "Limits & Derivatives",
        description: "Build intuition for rates of change.",
        lessons: [
          { _id: "64c261000000000000000001", ...lessonContent("Limits & Continuity", "https://www.youtube.com/watch?v=riXcZT2ICjA") },
          { _id: "64c261000000000000000002", ...lessonContent("Essence of Derivatives", "https://www.youtube.com/watch?v=9vKqVkMQHKk") },
        ],
      },
      {
        _id: "64c260000000000000000002",
        title: "Kinematics & Forces",
        description: "Apply math to motion and Newton's laws.",
        lessons: [
          { _id: "64c261000000000000000003", ...lessonContent("Velocity & Acceleration", "https://www.youtube.com/watch?v=ZM8ECpBuQYE") },
          { _id: "64c261000000000000000004", ...lessonContent("Newton's Laws in Action", "https://www.youtube.com/watch?v=kKKM8Y-u7ds") },
        ],
      },
      {
        _id: "64c260000000000000000003",
        title: "Integration & Energy",
        description: "Connect integrals with work and energy.",
        lessons: [
          { _id: "64c261000000000000000005", ...lessonContent("Integrals & Area Under Curves", "https://www.youtube.com/watch?v=rfG8ce4nNh0") },
          { _id: "64c261000000000000000006", ...lessonContent("Work, Energy & Conservation", "https://www.youtube.com/watch?v=w4QFJb9a8vo") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000007",
    title: "IELTS Preparation & Practical English Fluency",
    description: "Reading, writing, listening, speaking, and exam-prep strategies.",
    category: "Languages",
    difficulty: "intermediate",
    learningObjectives: [
      "Apply skimming, scanning, and keyword mapping in reading",
      "Structure high-scoring IELTS Task 2 essays",
      "Speak with coherence and natural fluency",
    ],
    curriculum: [
      {
        _id: "64c270000000000000000001",
        title: "Reading & Listening Mastery",
        description: "Techniques for comprehension and speed.",
        lessons: [
          { _id: "64c271000000000000000001", ...lessonContent("Skimming, Scanning & Keyword Mapping", "https://www.youtube.com/watch?v=4Z23fT9z2y8") },
          { _id: "64c271000000000000000002", ...lessonContent("Active Listening & Note-Taking", "https://www.youtube.com/watch?v=R9o4_48J200") },
        ],
      },
      {
        _id: "64c270000000000000000002",
        title: "Academic Writing",
        description: "Plan and write clear, cohesive essays.",
        lessons: [
          { _id: "64c271000000000000000003", ...lessonContent("Structuring Task 2 Essays", "https://www.youtube.com/watch?v=Y17B3a3x4cU") },
          { _id: "64c271000000000000000004", ...lessonContent("Cohesion, Linking & Grammar Range", "https://www.youtube.com/watch?v=7fQ2k1lM9xA") },
        ],
      },
      {
        _id: "64c270000000000000000003",
        title: "Speaking & Fluency",
        description: "Build confidence for interviews and everyday speech.",
        lessons: [
          { _id: "64c271000000000000000005", ...lessonContent("Speaking Part 2 Timed Practice", "https://www.youtube.com/watch?v=5y5N8gP0aXk") },
          { _id: "64c271000000000000000006", ...lessonContent("Pronunciation & Natural Idioms", "https://www.youtube.com/watch?v=2g1f3x9kL0M") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000008",
    title: "Sustainable Fitness, Nutrition & Mental Well-Being",
    description: "Evidence-based physical fitness, diet, and mental well-being routines.",
    category: "Health & Wellness",
    difficulty: "beginner",
    learningObjectives: [
      "Build a safe, sustainable weekly movement routine",
      "Balance macronutrients and hydration for daily energy",
      "Improve sleep hygiene and stress recovery",
    ],
    curriculum: [
      {
        _id: "64c280000000000000000001",
        title: "Safe Movement & Habits",
        description: "Start with mobility and sustainable routines.",
        lessons: [
          { _id: "64c281000000000000000001", ...lessonContent("Foundations of Strength & Mobility", "https://www.youtube.com/watch?v=g_tea8ZNk5A") },
          { _id: "64c281000000000000000002", ...lessonContent("Habit Formation Science", "https://www.youtube.com/watch?v=Wcs2PFz5q6g") },
        ],
      },
      {
        _id: "64c280000000000000000002",
        title: "Balanced Nutrition",
        description: "Practical, evidence-based eating habits.",
        lessons: [
          { _id: "64c281000000000000000003", ...lessonContent("Macronutrients & Meal Prep", "https://www.youtube.com/watch?v=fqhYBTg73fw") },
          { _id: "64c281000000000000000004", ...lessonContent("Hydration & Micronutrients", "https://www.youtube.com/watch?v=9iMGFqMmUFs") },
        ],
      },
      {
        _id: "64c280000000000000000003",
        title: "Sleep & Mental Recovery",
        description: "Protect sleep and manage daily stress.",
        lessons: [
          { _id: "64c281000000000000000005", ...lessonContent("Science of Sleep & Recovery", "https://www.youtube.com/watch?v=nm1TxQj9IsQ") },
          { _id: "64c281000000000000000006", ...lessonContent("Mindfulness & Stress Reset", "https://www.youtube.com/watch?v=ZToicYcHIOU") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000009",
    title: "Modern React & Interactive Web Interfaces",
    description: "Build responsive, interactive web interfaces and client-side logic.",
    category: "Frontend Development",
    difficulty: "intermediate",
    learningObjectives: [
      "Manage component state and side effects with React Hooks",
      "Implement client-side routing and protected views",
      "Optimize bundle size with code splitting and deploy to production",
    ],
    curriculum: [
      {
        _id: "64c290000000000000000001",
        title: "Component Architecture & Hooks",
        description: "Master React state, effects, and refs.",
        lessons: [
          { _id: "64c291000000000000000001", ...lessonContent("React Hooks Deep Dive", "https://www.youtube.com/watch?v=TNhaISOUy6Q") },
          { _id: "64c291000000000000000002", ...lessonContent("Custom Hooks & Reusable Logic", "https://www.youtube.com/watch?v=6ThXsUwLWvc") },
        ],
      },
      {
        _id: "64c290000000000000000002",
        title: "Routing & API Integration",
        description: "Connect your UI to backend APIs.",
        lessons: [
          { _id: "64c291000000000000000003", ...lessonContent("React Router & Protected Routes", "https://www.youtube.com/watch?v=Ul3y1LXxzdU") },
          { _id: "64c291000000000000000004", ...lessonContent("Data Fetching & Error States", "https://www.youtube.com/watch?v=00lxm_doFYw") },
        ],
      },
      {
        _id: "64c290000000000000000003",
        title: "Performance & Deployment",
        description: "Ship fast, production-ready React apps.",
        lessons: [
          { _id: "64c291000000000000000005", ...lessonContent("Code Splitting & Lazy Loading", "https://www.youtube.com/watch?v=KCrXgy8qtjM") },
          { _id: "64c291000000000000000006", ...lessonContent("Production Builds & Hosting", "https://www.youtube.com/watch?v=3e1GHCA3GP0") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000a",
    title: "Node.js, REST APIs & Database Architecture",
    description: "Server-side logic, data storage, authentication, and scalable API design.",
    category: "Backend Development",
    difficulty: "intermediate",
    learningObjectives: [
      "Design RESTful Express APIs with input validation",
      "Model MongoDB schemas and indexes for performance",
      "Implement JWT access/refresh authentication and rate limiting",
    ],
    curriculum: [
      {
        _id: "64c2a0000000000000000001",
        title: "Express APIs & Middleware",
        description: "Build clean, modular backend routes.",
        lessons: [
          { _id: "64c2a1000000000000000001", ...lessonContent("Node.js & Express Crash Course", "https://www.youtube.com/watch?v=Oe421EPjeBE") },
          { _id: "64c2a1000000000000000002", ...lessonContent("Validation & Error Middleware", "https://www.youtube.com/watch?v=uVwtVBpw7RQ") },
        ],
      },
      {
        _id: "64c2a0000000000000000002",
        title: "Databases & Schema Design",
        description: "Store and query data efficiently.",
        lessons: [
          { _id: "64c2a1000000000000000003", ...lessonContent("MongoDB Schema Design", "https://www.youtube.com/watch?v=leNCfU5SYR8") },
          { _id: "64c2a1000000000000000004", ...lessonContent("Indexing & Query Optimization", "https://www.youtube.com/watch?v=HSIh8BWxH6Y") },
        ],
      },
      {
        _id: "64c2a0000000000000000003",
        title: "Authentication & Security",
        description: "Protect endpoints and user sessions.",
        lessons: [
          { _id: "64c2a1000000000000000005", ...lessonContent("JWT Access & Refresh Tokens", "https://www.youtube.com/watch?v=mbsmsi7l3r4") },
          { _id: "64c2a1000000000000000006", ...lessonContent("Rate Limiting & Helmet Security", "https://www.youtube.com/watch?v=46_N7fV9b1M") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000b",
    title: "Practical LLMs, Prompt Engineering & Data Workflows",
    description: "Work with AI models, craft effective prompts, and automate data analysis.",
    category: "AI & Machine Learning",
    difficulty: "beginner",
    learningObjectives: [
      "Understand how Large Language Models generate text",
      "Write structured, few-shot, and constraint-driven prompts",
      "Automate data cleaning and summarization workflows",
    ],
    curriculum: [
      {
        _id: "64c2b0000000000000000001",
        title: "LLM Fundamentals",
        description: "Understand how modern AI models work.",
        lessons: [
          { _id: "64c2b1000000000000000001", ...lessonContent("Intro to Large Language Models", "https://www.youtube.com/watch?v=zjkBMFhNj_g") },
          { _id: "64c2b1000000000000000002", ...lessonContent("Tokens, Context Windows & Temperature", "https://www.youtube.com/watch?v=wjZofJX0v4M") },
        ],
      },
      {
        _id: "64c2b0000000000000000002",
        title: "Prompt Engineering",
        description: "Get reliable, structured outputs from LLMs.",
        lessons: [
          { _id: "64c2b1000000000000000003", ...lessonContent("Structured Prompting & Few-Shot", "https://www.youtube.com/watch?v=_ZvnD73m40o") },
          { _id: "64c2b1000000000000000004", ...lessonContent("Chain-of-Thought & Verification", "https://www.youtube.com/watch?v=dOxUroR57xs") },
        ],
      },
      {
        _id: "64c2b0000000000000000003",
        title: "Data & Automation Workflows",
        description: "Apply AI to real-world data tasks.",
        lessons: [
          { _id: "64c2b1000000000000000005", ...lessonContent("Summarizing & Cleaning Data with AI", "https://www.youtube.com/watch?v=r-uOLxNrNk8") },
          { _id: "64c2b1000000000000000006", ...lessonContent("Building Reliable AI Automations", "https://www.youtube.com/watch?v=F1s2p3q4r5s") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000c",
    title: "Chess Basics",
    description: "Learn chess rules, piece movement, and checkmate patterns on an interactive 8x8 chessboard.",
    category: "Hobbies & Everyday Skills",
    difficulty: "beginner",
    learningObjectives: [
      "Understand algebraic coordinates and pawn movement",
      "Master rook, bishop, queen, knight, and king rules",
      "Escape check and deliver a 1-move back-rank checkmate",
    ],
    curriculum: [
      {
        _id: "64c2c0000000000000000001",
        title: "Pieces & Movement",
        description: "Hands-on practice with pawns, rooks, bishops, queens, and knights.",
        lessons: [
          { _id: "64c2c1000000000000000001", ...lessonContent("Lesson 1: The Board & Pawns", "https://www.youtube.com/watch?v=OCSbzArwB10") },
          { _id: "64c2c1000000000000000002", ...lessonContent("Lesson 2: Rooks & Bishops", "https://www.youtube.com/watch?v=OCSbzArwB10") },
          { _id: "64c2c1000000000000000003", ...lessonContent("Lesson 3: The Queen", "https://www.youtube.com/watch?v=OCSbzArwB10") },
          { _id: "64c2c1000000000000000004", ...lessonContent("Lesson 4: The Knight", "https://www.youtube.com/watch?v=OCSbzArwB10") },
        ],
      },
      {
        _id: "64c2c0000000000000000002",
        title: "Check & Checkmate",
        description: "Defend your king and finish the game.",
        lessons: [
          { _id: "64c2c1000000000000000005", ...lessonContent("Lesson 5: The King & Check", "https://www.youtube.com/watch?v=OCSbzArwB10") },
          { _id: "64c2c1000000000000000006", ...lessonContent("Lesson 6: Simple Checkmates", "https://www.youtube.com/watch?v=OCSbzArwB10") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000d",
    title: "Productivity, Focus & Study Habits",
    description: "Building better habits, focus, and daily routines with practical exercises.",
    category: "Personal Development",
    difficulty: "beginner",
    learningObjectives: ["Design a distraction-free study block", "Apply time-blocking and habit stacking"],
    curriculum: [
      {
        _id: "64c2d0000000000000000001",
        title: "Focus & Time Management",
        lessons: [
          { _id: "64c2d1000000000000000001", ...lessonContent("Time-Blocking & Deep Work", "https://www.youtube.com/watch?v=5hinogeybAo") },
          { _id: "64c2d1000000000000000002", ...lessonContent("Active Recall & Study Skills", "https://www.youtube.com/watch?v=ukLnPbIffxE") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000e",
    title: "Freelancing & Small Business Foundations",
    description: "Starting small projects, managing clients, budgeting, and working independently.",
    category: "Business & Freelancing",
    difficulty: "intermediate",
    learningObjectives: ["Scope client projects clearly", "Price services and track side-hustle cash flow"],
    curriculum: [
      {
        _id: "64c2e0000000000000000001",
        title: "Clients & Budgeting",
        lessons: [
          { _id: "64c2e1000000000000000001", ...lessonContent("Client Proposals & Scope", "https://www.youtube.com/watch?v=1g6X8b2aQ7E") },
          { _id: "64c2e1000000000000000002", ...lessonContent("Freelance Pricing & Cash Flow", "https://www.youtube.com/watch?v=4V3Q1x9nL2k") },
        ],
      },
    ],
  },
  {
    _id: "64c20000000000000000000f",
    title: "Social Media, Copywriting & Branding",
    description: "Growing an audience and promoting ideas online with clear content strategy.",
    category: "Digital Marketing",
    difficulty: "beginner",
    learningObjectives: ["Write engaging hooks and clear calls to action", "Plan a consistent weekly content calendar"],
    curriculum: [
      {
        _id: "64c2f0000000000000000001",
        title: "Content & Copywriting",
        lessons: [
          { _id: "64c2f1000000000000000001", ...lessonContent("Copywriting Frameworks", "https://www.youtube.com/watch?v=9Q9y5X2mN1o") },
          { _id: "64c2f1000000000000000002", ...lessonContent("Content Calendars & Branding", "https://www.youtube.com/watch?v=3p8L1x7qR4s") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000010",
    title: "Creative Writing & Storytelling Craft",
    description: "Expressing ideas clearly and keeping readers engaged across essays and scripts.",
    category: "Writing & Storytelling",
    difficulty: "intermediate",
    learningObjectives: ["Structure compelling narratives", "Edit drafts for clarity, tone, and pacing"],
    curriculum: [
      {
        _id: "64c210100000000000000001",
        title: "Structure & Tone",
        lessons: [
          { _id: "64c211100000000000000001", ...lessonContent("Story Arcs & Openings", "https://www.youtube.com/watch?v=8S0FDjFBj8o") },
          { _id: "64c211100000000000000002", ...lessonContent("Editing & Clear Prose", "https://www.youtube.com/watch?v=vtIzMaLkCaM") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000011",
    title: "Music Theory & Clean Audio Recording",
    description: "Learning rhythm, chords, and recording clean audio for instruments or podcasts.",
    category: "Music & Audio",
    difficulty: "beginner",
    learningObjectives: ["Read basic rhythm and chord progressions", "Record and clean up voice or instrument tracks"],
    curriculum: [
      {
        _id: "64c210200000000000000001",
        title: "Theory & Recording",
        lessons: [
          { _id: "64c211200000000000000001", ...lessonContent("Rhythm, Scales & Chords", "https://www.youtube.com/watch?v=rgaTLrZGlk0") },
          { _id: "64c211200000000000000002", ...lessonContent("Podcast & Home Audio Setup", "https://www.youtube.com/watch?v=4c2X9k1mP3q") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000012",
    title: "Personal Finance & Smart Budgeting",
    description: "Managing everyday money, saving, basic investing, and tax fundamentals.",
    category: "Personal Finance",
    difficulty: "beginner",
    learningObjectives: ["Build a monthly 50/30/20 budget", "Understand compound interest and index investing"],
    curriculum: [
      {
        _id: "64c210300000000000000001",
        title: "Budgeting & Investing",
        lessons: [
          { _id: "64c211300000000000000001", ...lessonContent("Simple Monthly Budgeting", "https://www.youtube.com/watch?v=HQzoZfc3GwQ") },
          { _id: "64c211300000000000000002", ...lessonContent("Saving & Index Investing Basics", "https://www.youtube.com/watch?v=fwe-PjrX23o") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000013",
    title: "Resumes, Interviews & Public Speaking",
    description: "Preparing for jobs, communicating clearly, and building interview confidence.",
    category: "Career & Job Skills",
    difficulty: "beginner",
    learningObjectives: ["Write an impact-focused resume", "Answer behavioral interview questions using STAR"],
    curriculum: [
      {
        _id: "64c210400000000000000001",
        title: "Job Readiness",
        lessons: [
          { _id: "64c211400000000000000001", ...lessonContent("Resume & Portfolio Essentials", "https://www.youtube.com/watch?v=Tt08KmFfIYQ") },
          { _id: "64c211400000000000000002", ...lessonContent("STAR Interviews & Speaking", "https://www.youtube.com/watch?v=0siE31sqz0Q") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000014",
    title: "Excel, Sheets & Notion Productivity",
    description: "Organizing work, making clean slides, and handling everyday spreadsheets.",
    category: "Office & Productivity Tools",
    difficulty: "beginner",
    learningObjectives: ["Use essential spreadsheet formulas and pivot tables", "Organize projects in Notion"],
    curriculum: [
      {
        _id: "64c210500000000000000001",
        title: "Spreadsheets & Workspaces",
        lessons: [
          { _id: "64c211500000000000000001", ...lessonContent("Excel & Google Sheets Formulas", "https://www.youtube.com/watch?v=Vl0H-qTclOg") },
          { _id: "64c211500000000000000002", ...lessonContent("Notion & Clean Presentations", "https://www.youtube.com/watch?v=oTahLEX3NXo") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000015",
    title: "Effective Teaching & Online Coaching",
    description: "Explaining topics clearly, planning lessons, and giving constructive feedback.",
    category: "Teaching & Tutoring",
    difficulty: "intermediate",
    learningObjectives: ["Structure engaging 30-minute lessons", "Give actionable, encouraging feedback"],
    curriculum: [
      {
        _id: "64c210600000000000000001",
        title: "Lesson Design & Feedback",
        lessons: [
          { _id: "64c211600000000000000001", ...lessonContent("Lesson Planning Frameworks", "https://www.youtube.com/watch?v=1X2k9mP4q7R") },
          { _id: "64c211600000000000000002", ...lessonContent("Active Engagement & Feedback", "https://www.youtube.com/watch?v=2Y3n8rQ5t9S") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000016",
    title: "Phone Photography & Short-Form Video",
    description: "Capturing clean photos and videos using natural lighting and framing.",
    category: "Photography & Video",
    difficulty: "beginner",
    learningObjectives: ["Apply rule-of-thirds composition", "Use natural window lighting and quick mobile edits"],
    curriculum: [
      {
        _id: "64c210700000000000000001",
        title: "Composition & Lighting",
        lessons: [
          { _id: "64c211700000000000000001", ...lessonContent("Framing & Natural Lighting", "https://www.youtube.com/watch?v=7ZVyNjKSr0M") },
          { _id: "64c211700000000000000002", ...lessonContent("Short-Form Video Editing", "https://www.youtube.com/watch?v=9A4k2mP8q1T") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000017",
    title: "Home Organization, Cooking & DIY Basics",
    description: "Practical everyday skills for running a home, cooking, and simple repairs.",
    category: "Lifestyle & Home",
    difficulty: "beginner",
    learningObjectives: ["Organize living spaces with simple checklists", "Master basic kitchen knife skills and home fixes"],
    curriculum: [
      {
        _id: "64c210800000000000000001",
        title: "Everyday Home Skills",
        lessons: [
          { _id: "64c211800000000000000001", ...lessonContent("Home Organization Checklists", "https://www.youtube.com/watch?v=3B5m9nQ2w4U") },
          { _id: "64c211800000000000000002", ...lessonContent("Essential Cooking & DIY Repairs", "https://www.youtube.com/watch?v=4C6n0pR3x5V") },
        ],
      },
    ],
  },
  {
    _id: "64c200000000000000000018",
    title: "World History, Philosophy & Big Ideas",
    description: "Understanding people, cultures, and big ideas from the past and present.",
    category: "History & Humanities",
    difficulty: "intermediate",
    learningObjectives: ["Connect major historical turning points", "Analyze classic philosophical questions"],
    curriculum: [
      {
        _id: "64c210900000000000000001",
        title: "History & Ideas",
        lessons: [
          { _id: "64c211900000000000000001", ...lessonContent("Turning Points in World History", "https://www.youtube.com/watch?v=Yocja_N5s1I") },
          { _id: "64c211900000000000000002", ...lessonContent("Introduction to Philosophy", "https://www.youtube.com/watch?v=1A_CAkYt3GY") },
        ],
      },
    ],
  },
];

const courseIds = courseBlueprints.map((course) => course._id);
const quizId = "64c300000000000000000001";
const htmlQuizId = "64c300000000000000000002";
const seededAnnouncementIds = [
  "64c310000000000000000001",
  "64c310000000000000000002",
];
const seededDiscussionIds = [
  "64c320000000000000000001",
  "64c320000000000000000002",
];

async function resetSeedData() {
  const emails = usersToSeed.map((user) => user.email);
  const existingUsers = await User.find({ email: { $in: emails } }).select("_id");
  const studentIds = existingUsers.map((user) => user._id);
  const affectedEnrollments = [
    ...(studentIds.length ? [{ student: { $in: studentIds } }] : []),
    { course: { $in: courseIds } },
  ];

  await Promise.all([
    Enrollment.deleteMany({ $or: affectedEnrollments }),
    QuizAttempt.deleteMany({ quiz: quizId }),
    Quiz.deleteMany({ _id: quizId }),
    Announcement.deleteMany({ _id: { $in: seededAnnouncementIds } }),
    Discussion.deleteMany({ _id: { $in: seededDiscussionIds } }),
    LessonNote.deleteMany({ course: { $in: courseIds } }),
    LessonBookmark.deleteMany({ course: { $in: courseIds } }),
    Course.deleteMany({ _id: { $in: courseIds } }),
    User.deleteMany({ email: { $in: emails } }),
  ]);
}

async function seedData() {
  const password = await bcrypt.hash(demoPassword, 12);
  const seededUsers = {};
  for (const user of usersToSeed) {
    seededUsers[user.key] = await User.findOneAndUpdate(
      { email: user.email },
      {
        $set: {
          name: user.name,
          email: user.email,
          role: user.role,
          password,
          emailVerified: true,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const seededCourses = [];
  for (const blueprint of courseBlueprints) {
    const { _id, ...courseData } = blueprint;
    const course = await Course.findOneAndUpdate(
      { _id },
      {
        $set: {
          ...courseData,
          teacher: seededUsers.teacher._id,
          status: "published",
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    seededCourses.push(course);
  }

  const courseOne = seededCourses[0];
  const courseOneLessonIds = courseOne.curriculum.flatMap((module) =>
    module.lessons.map((lesson) => String(lesson._id)),
  );
  const completionDate = new Date();
  for (const student of [seededUsers.studentOne, seededUsers.studentTwo]) {
    for (const course of seededCourses) {
      const completedLessons = student === seededUsers.studentOne && course._id.equals(courseOne._id)
        ? courseOneLessonIds
        : student === seededUsers.studentTwo && course._id.equals(seededCourses[1]._id)
          ? [String(course.curriculum[0].lessons[0]._id)]
          : [];
      const completed = completedLessons.length === course.curriculum
        .flatMap((module) => module.lessons)
        .length;
      await Enrollment.findOneAndUpdate(
        { student: student._id, course: course._id },
        {
          $set: {
            student: student._id,
            course: course._id,
            status: completed ? "completed" : "active",
            completedLessons,
            progressPercent: completed
              ? 100
              : Math.round(
                  (completedLessons.length
                    / course.curriculum.flatMap((module) => module.lessons).length)
                    * 100,
                ),
            completedAt: completed ? completionDate : null,
            lastAccessedAt: completionDate,
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
    }
  }

  await Quiz.findOneAndUpdate(
    { _id: quizId },
    {
      $set: {
        course: courseOne._id,
        lesson: courseOne.curriculum[0].lessons[0]._id,
        teacher: seededUsers.teacher._id,
        title: "Web Foundations Checkpoint",
        description: "Review key ideas from the first module.",
        passingScore: 70,
        maxAttempts: 3,
        allowRetry: true,
        status: "published",
        questions: [{
          text: "Which element is best for the main page content?",
          type: "single",
          options: [
            { text: "<main>", isCorrect: true },
            { text: "<span>", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "The main element identifies the primary content of a page.",
          points: 1,
          order: 0,
        }],
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  const htmlCourse = await Course.findById("64c200000000000000000004");
  if (htmlCourse) {
    await Quiz.findOneAndUpdate(
      { _id: htmlQuizId },
      {
        $set: {
          course: htmlCourse._id,
          lesson: htmlCourse.curriculum[0].lessons[0]._id,
          teacher: seededUsers.teacher._id,
          title: "HTML5 & Semantic Web Quiz",
          description: "Test your understanding of HTML5 tags, semantics, and forms.",
          passingScore: 70,
          maxAttempts: 3,
          allowRetry: true,
          status: "published",
          questions: [
            {
              text: "Which HTML5 element represents self-contained content like a blog post or news story?",
              type: "single",
              options: [
                { text: "<article>", isCorrect: true },
                { text: "<div>", isCorrect: false },
                { text: "<span>", isCorrect: false },
              ],
              correctAnswerIndex: 0,
              explanation: "<article> is used for independent, self-contained content.",
              points: 1,
              order: 0,
            },
            {
              text: "Which attribute makes an <input> field mandatory before form submission?",
              type: "single",
              options: [
                { text: "mandatory", isCorrect: false },
                { text: "required", isCorrect: true },
                { text: "validate", isCorrect: false },
              ],
              correctAnswerIndex: 1,
              explanation: "The boolean `required` attribute enforces native browser validation.",
              points: 1,
              order: 1,
            },
            {
              text: "Which element provides alternative text for an <img> when it cannot be displayed?",
              type: "single",
              options: [
                { text: "title", isCorrect: false },
                { text: "alt", isCorrect: true },
                { text: "caption", isCorrect: false },
              ],
              correctAnswerIndex: 1,
              explanation: "The `alt` attribute is essential for accessibility and broken-image fallback.",
              points: 1,
              order: 2,
            },
          ],
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const categoryQuizzes = [
    {
      _id: "64c300000000000000000003",
      courseId: "64c200000000000000000005",
      title: "UI/UX & Figma Checkpoint",
      description: "Test your knowledge of visual hierarchy, components, and prototyping.",
      questions: [
        {
          text: "Why do design systems commonly use an 8px spacing grid?",
          type: "single",
          options: [
            { text: "It scales cleanly across common screen densities and keeps spacing consistent", isCorrect: true },
            { text: "It is required by CSS", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "8px is divisible by 2 and 4, making it ideal for responsive scaling.",
          points: 1,
          order: 0,
        },
        {
          text: "What is the main benefit of Figma Component Variants?",
          type: "single",
          options: [
            { text: "They group related states (e.g., hover, disabled) into one reusable component", isCorrect: true },
            { text: "They automatically export backend code", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Variants keep component libraries organized and easy to swap.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000004",
      courseId: "64c200000000000000000006",
      title: "Calculus & Physics Quiz",
      description: "Check your understanding of derivatives, kinematics, and integrals.",
      questions: [
        {
          text: "What does the derivative of a position-time function represent?",
          type: "single",
          options: [
            { text: "Instantaneous velocity", isCorrect: true },
            { text: "Total distance traveled", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "The rate of change of position with respect to time is velocity.",
          points: 1,
          order: 0,
        },
        {
          text: "What does a definite integral geometrically represent?",
          type: "single",
          options: [
            { text: "The signed area under a curve", isCorrect: true },
            { text: "The slope of a tangent line", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Integration sums infinitesimal slices to find accumulated area.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000005",
      courseId: "64c200000000000000000007",
      title: "IELTS Strategy Quiz",
      description: "Review reading, writing, and speaking strategies.",
      questions: [
        {
          text: "Which reading technique helps you locate a specific date or name quickly?",
          type: "single",
          options: [
            { text: "Scanning", isCorrect: true },
            { text: "Memorizing every paragraph", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Scanning lets you spot specific details without reading every word.",
          points: 1,
          order: 0,
        },
        {
          text: "What should each body paragraph in an IELTS Task 2 essay start with?",
          type: "single",
          options: [
            { text: "A clear topic sentence", isCorrect: true },
            { text: "A list of unrelated idioms", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "A topic sentence states the main idea of the paragraph clearly.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000006",
      courseId: "64c200000000000000000008",
      title: "Health & Wellness Checkpoint",
      description: "Verify key principles of sustainable fitness, nutrition, and sleep.",
      questions: [
        {
          text: "How many hours of sleep are generally recommended for adult recovery?",
          type: "single",
          options: [
            { text: "7–9 hours", isCorrect: true },
            { text: "3–4 hours", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "7–9 hours supports physical recovery, memory, and mood.",
          points: 1,
          order: 0,
        },
        {
          text: "What matters most for long-term fitness progress?",
          type: "single",
          options: [
            { text: "Consistent, sustainable weekly habits", isCorrect: true },
            { text: "Extreme one-day workouts", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Consistency over weeks and months drives lasting results.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000007",
      courseId: "64c200000000000000000009",
      title: "React & Frontend Quiz",
      description: "Test your knowledge of React hooks, routing, and performance.",
      questions: [
        {
          text: "Which hook is used to run side effects like data fetching after render?",
          type: "single",
          options: [
            { text: "useEffect", isCorrect: true },
            { text: "useMemo", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "useEffect synchronizes a component with external systems.",
          points: 1,
          order: 0,
        },
        {
          text: "What does route-based code splitting with React.lazy() improve?",
          type: "single",
          options: [
            { text: "Initial page load time by loading routes on demand", isCorrect: true },
            { text: "Database query speed", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Code splitting reduces the initial JavaScript bundle size.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000008",
      courseId: "64c20000000000000000000a",
      title: "Backend & API Architecture Quiz",
      description: "Check your understanding of Express, MongoDB, and JWT security.",
      questions: [
        {
          text: "Why are refresh tokens commonly stored in HTTP-only cookies?",
          type: "single",
          options: [
            { text: "To protect them from being read by client-side JavaScript (XSS)", isCorrect: true },
            { text: "To make them visible in URLs", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "HTTP-only cookies cannot be accessed via document.cookie.",
          points: 1,
          order: 0,
        },
        {
          text: "What does adding a MongoDB index on a frequently queried field do?",
          type: "single",
          options: [
            { text: "Speeds up read queries by avoiding full collection scans", isCorrect: true },
            { text: "Deletes duplicate documents automatically", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Indexes allow MongoDB to locate matching documents quickly.",
          points: 1,
          order: 1,
        },
      ],
    },
    {
      _id: "64c300000000000000000009",
      courseId: "64c20000000000000000000b",
      title: "AI & Prompt Engineering Quiz",
      description: "Test your understanding of LLMs and structured prompting.",
      questions: [
        {
          text: "What is few-shot prompting?",
          type: "single",
          options: [
            { text: "Providing a few input/output examples in the prompt to guide the model", isCorrect: true },
            { text: "Training a model from scratch", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Few-shot examples demonstrate the exact format and style you want.",
          points: 1,
          order: 0,
        },
        {
          text: "Why should AI-generated code or data summaries always be verified?",
          type: "single",
          options: [
            { text: "LLMs can hallucinate plausible-sounding but incorrect details", isCorrect: true },
            { text: "LLMs cannot output JSON", isCorrect: false },
          ],
          correctAnswerIndex: 0,
          explanation: "Verification against ground truth ensures reliability.",
          points: 1,
          order: 1,
        },
      ],
    },
  ];

  for (const item of categoryQuizzes) {
    const targetCourse = await Course.findById(item.courseId);
    if (!targetCourse) continue;
    await Quiz.findOneAndUpdate(
      { _id: item._id },
      {
        $set: {
          course: targetCourse._id,
          lesson: targetCourse.curriculum[0].lessons[0]._id,
          teacher: seededUsers.teacher._id,
          title: item.title,
          description: item.description,
          passingScore: 70,
          maxAttempts: 3,
          allowRetry: true,
          status: "published",
          questions: item.questions,
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const announcements = [
    {
      _id: seededAnnouncementIds[0],
      course: courseOne._id,
      teacher: seededUsers.teacher._id,
      title: "Welcome to Web Development Foundations",
      message: "Start with the first lesson and share questions in the course discussion.",
      pinned: true,
    },
    {
      _id: seededAnnouncementIds[1],
      course: seededCourses[1]._id,
      teacher: seededUsers.teacher._id,
      title: "Practice dataset available",
      message: "Use the lesson resources to find a small dataset for your practice.",
      pinned: false,
    },
  ];
  for (const announcement of announcements) {
    const { _id, ...announcementData } = announcement;
    await Announcement.findOneAndUpdate(
      { _id },
      { $set: announcementData },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  const discussions = [
    {
      _id: seededDiscussionIds[0],
      course: courseOne._id,
      lesson: courseOne.curriculum[0].lessons[0]._id,
      author: seededUsers.studentOne._id,
      body: "What is one practical way to check semantic structure?",
    },
    {
      _id: seededDiscussionIds[1],
      course: courseOne._id,
      lesson: courseOne.curriculum[0].lessons[0]._id,
      author: seededUsers.teacher._id,
      body: "Inspect the page outline and verify that each region has a clear purpose.",
    },
  ];
  for (const discussion of discussions) {
    const { _id, ...discussionData } = discussion;
    await Discussion.findOneAndUpdate(
      { _id },
      { $set: discussionData },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
  }

  console.log("Academia demo data is ready.");
  console.log(`Demo password for all accounts: ${demoPassword}`);
  console.table(usersToSeed.map(({ key, email, role }) => ({
    role,
    email,
    password: demoPassword,
    account: key,
  })));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((argument) => argument !== "--reset")) {
    throw new Error("Supported option: --reset");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("The demo seed script cannot run with NODE_ENV=production.");
  }
  if (process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("ALLOW_DEMO_SEED=true is required to run the demo seed script.");
  }
  if (!demoPassword) {
    throw new Error("SEED_DEMO_PASSWORD must be set to run the demo seed script.");
  }

  await connectDB();
  if (args.includes("--reset")) {
    await resetSeedData();
  }
  await seedData();
}

try {
  await main();
} catch (error) {
  console.error("Demo seeding failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
