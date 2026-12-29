import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  ChevronDown,
  HeartHandshake,
  Search,
  SlidersHorizontal,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  ScrollText,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { AuthPage } from "./AuthPage";
import { ThemeProvider, ThemeToggle } from "./Theme";
import { apiBase } from "./api";
import { UiState } from "./UiState";
import { HeroCarousel } from "./HeroCarousel";
import { NotificationBell, NotificationCenter } from "./NotificationCenter";
import {
  AdminChristianResourcesPage,
  ChristianResourcesPage,
} from "./ChristianResourcesPage";
import {
  AdminModerationPage,
  CrisisSupportPage,
  ProfileReportForm,
  SafetyPage,
} from "./SafetyPages";

const MessagingPage = lazy(() =>
  import("./MessagingPage").then((module) => ({
    default: module.MessagingPage,
  })),
);
const CrisisResourceAdminPage = lazy(() =>
  import("./CrisisResourceAdminPage").then((module) => ({
    default: module.CrisisResourceAdminPage,
  })),
);
const AdminOperationsPage = lazy(() =>
  import("./AdminOperationsPage").then((module) => ({
    default: module.AdminOperationsPage,
  })),
);
const PaymentsPage = lazy(() =>
  import("./PaymentsPage").then((module) => ({ default: module.PaymentsPage })),
);

type Story = {
  name: string;
  role: string;
  quote: string;
  initials: string;
  color: string;
};

const steps = [
  {
    number: "01",
    title: "Tell us what you need",
    text: "Share a little about what support could look like. You stay in control of what you share.",
  },
  {
    number: "02",
    title: "Explore verified care",
    text: "Browse thoughtful profiles by specialty, language, availability and faith compatibility.",
  },
  {
    number: "03",
    title: "Choose your next step",
    text: "Request an appointment and begin a private, professional relationship at your pace.",
  },
];

const psychologists = [
  {
    name: "Dr. Leah Okafor",
    specialty: "Anxiety, identity & life transitions",
    detail: "English · Telehealth",
    initials: "LO",
    color: "#38BDF8",
  },
  {
    name: "Dr. Benjamin Reed",
    specialty: "Relationships, grief & resilience",
    detail: "English · In person + online",
    initials: "SR",
    color: "#8B5CF6",
  },
  {
    name: "Dr. Elena Torres",
    specialty: "Family, trauma-informed care",
    detail: "English · Español · Telehealth",
    initials: "ET",
    color: "#14B8A6",
  },
];

const stories: Story[] = [
  {
    name: "Dr. Maya Okafor",
    role: "Clinical psychologist",
    quote:
      "The most meaningful work starts with listening without rushing to fix. PERSPECTIVES makes room for that kind of care.",
    initials: "MO",
    color: "#38BDF8",
  },
  {
    name: "Dr. Samuel Reed",
    role: "Counseling psychologist",
    quote:
      "People deserve support that respects both their professional needs and the values that shape their lives.",
    initials: "SR",
    color: "#8B5CF6",
  },
  {
    name: "Jordan, patient",
    role: "PERSPECTIVES community",
    quote:
      "I appreciated being able to choose how faith showed up in the conversation. The process felt clear and human.",
    initials: "J",
    color: "#14B8A6",
  },
];

const faqs = [
  [
    "What does Christian psychology mean here?",
    "It means you can connect with a verified professional who is open to discussing Christian faith when you welcome it. Your preferences guide the experience.",
  ],
  [
    "How are psychologists verified?",
    "Profiles are reviewed by the PERSPECTIVES team. Verification includes professional identity and credential checks before a psychologist can appear in discovery.",
  ],
  [
    "Is this emergency support?",
    "PERSPECTIVES is not an emergency service. If there is immediate danger or a risk of harm, contact local emergency services, a crisis service or a trusted person now.",
  ],
  [
    "Does Scripture replace professional treatment?",
    "No. Prayer, Scripture and faith resources may be meaningful supports, but they never replace psychological, medical or emergency care.",
  ],
];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={compact ? "logo logo-compact" : "logo"}
      aria-label="PERSPECTIVES"
    >
      <svg className="logo-symbol" viewBox="0 0 48 48" aria-hidden="true">
        <circle
          cx="24"
          cy="24"
          r="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          opacity=".42"
        />
        <ellipse
          cx="24"
          cy="24"
          rx="8"
          ry="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          transform="rotate(42 24 24)"
        />
        <ellipse
          cx="24"
          cy="24"
          rx="8"
          ry="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          transform="rotate(-42 24 24)"
        />
        <circle cx="24" cy="24" r="4" fill="#22D3EE" />
      </svg>
      {!compact && <span className="logo-word">PERSPECTIVES</span>}
    </span>
  );
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [role, setRole] = useState<"patient" | "psychologist">("patient");
  const [storyIndex, setStoryIndex] = useState(0);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const story = stories[storyIndex];
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="site-shell" id="top">
      <header className="site-header">
        <a href="#top" className="brand" onClick={closeMenu}>
          <Logo />
        </a>
        <button
          className="menu-toggle"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav
          className={menuOpen ? "main-nav is-open" : "main-nav"}
          aria-label="Main navigation"
        >
          <Link to="/how-it-works" onClick={closeMenu}>
            How it works
          </Link>
          <Link to="/psychologists" onClick={closeMenu}>
            Psychologists
          </Link>
          <Link to="/safety" onClick={closeMenu}>
            Safety
          </Link>
          <Link to="/resources" onClick={closeMenu}>
            Resources
          </Link>
          <Link to="/about" onClick={closeMenu}>
            About
          </Link>
          <Link to="/faq" onClick={closeMenu}>
            FAQ
          </Link>
          <ThemeToggle />
          <Link className="nav-login" to="/login" onClick={closeMenu}>
            Sign in
          </Link>
          <Link
            className="button button-small"
            to="/psychologists"
            onClick={closeMenu}
          >
            Find a Psychologist <ArrowRight size={15} />
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero section-grid">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" /> Professional care · room for
              faith
            </p>
            <h1
              className="hero-title"
              aria-label="A new perspective on mental health"
            >
              <span className="hero-title-line">A NEW PERSPECTIVE</span>
              <span className="hero-title-line hero-title-gradient">
                ON MENTAL HEALTH
              </span>
            </h1>
            <p className="hero-subheadline">
              Care that honors the whole of you.
            </p>
            <p className="hero-lede">
              Find thoughtful, private support from a verified Christian
              psychologist—professionally grounded, compassionate and shaped
              around your values.
            </p>
            <div className="hero-actions" id="start">
              <Link
                className="button"
                to="/psychologists"
                aria-label="Find your support"
              >
                Find a Psychologist <ArrowRight size={17} />
              </Link>
              <Link
                className="button button-outline"
                to="/join-as-psychologist"
              >
                Join as a Psychologist
              </Link>
            </div>
            <p className="microcopy">
              <ShieldCheck size={15} /> Verified professionals · Private by
              design · Your pace
            </p>
          </div>
          <HeroCarousel />
        </section>

        <section className="trust-strip">
          <p>
            <ShieldCheck size={17} /> Reviewed professionals
          </p>
          <p>
            <HeartHandshake size={17} /> Care without judgment
          </p>
          <p>
            <LockIcon /> Privacy at the center
          </p>
        </section>

        <section className="section intro-section" id="how-it-works">
          <div className="section-intro">
            <p className="eyebrow">How PERSPECTIVES works</p>
            <h2>
              Support can begin <em>simply.</em>
            </h2>
            <p>
              You do not need perfect words or a polished story. Start with what
              feels possible, then take the next step with a professional who
              understands the importance of being heard.
            </p>
          </div>
          <div className="steps-grid">
            {steps.map((step) => (
              <article className="step" key={step.number}>
                <span className="step-number">{step.number}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="journeys section">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Two ways to begin</p>
              <h2>
                Designed around <em>your journey.</em>
              </h2>
            </div>
            <span className="section-aside">Clear steps. Human support.</span>
          </div>
          <div className="journey-grid">
            <article className="journey-card journey-patient">
              <div className="journey-icon">
                <Users />
              </div>
              <p className="eyebrow">For patients</p>
              <h3>Find support that feels like a fit.</h3>
              <p>
                Explore verified psychologists, share your preferences and
                request a session when you are ready.
              </p>
              <a className="text-link" href="#psychologists">
                Explore the experience <ArrowRight size={16} />
              </a>
            </article>
            <article className="journey-card journey-pro">
              <div className="journey-icon">
                <Stethoscope />
              </div>
              <p className="eyebrow">For psychologists</p>
              <h3>Grow a practice grounded in care.</h3>
              <p>
                Create a professional profile, manage availability and connect
                with people seeking thoughtful support.
              </p>
              <a className="text-link" href="#for-psychologists">
                Learn about joining <ArrowRight size={16} />
              </a>
            </article>
          </div>
        </section>

        <section className="faith-section" id="faith">
          <div className="faith-visual">
            <img
              src="/peace-of-mind.svg"
              alt="A peaceful moonlit lake with still water, distant hills and a quiet plant silhouette"
            />
            <span className="visual-caption">A quiet place to breathe</span>
          </div>
          <div className="faith-copy">
            <p className="eyebrow eyebrow-light">Faith, on your terms</p>
            <h2>
              Your faith can be part of care—<em>when you want it.</em>
            </h2>
            <p>
              Christian faith is welcomed as an optional, respectful part of the
              experience. You decide whether prayer, Scripture or faith-based
              reflection belongs in your support journey.
            </p>
            <a className="button button-light" href="#resources">
              Explore faith resources <ArrowRight size={17} />
            </a>
          </div>
          <div className="faith-panel">
            <Sparkles size={22} />
            <h3>Professional care comes first.</h3>
            <p>
              Faith resources can complement support, but never replace
              psychological, medical or emergency care.
            </p>
          </div>
        </section>

        <section
          className="section psychologists-section"
          id="psychologists"
          data-testid="match"
        >
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">Meet the community</p>
              <h2>
                Verified people. <em>Real presence.</em>
              </h2>
            </div>
            <a className="text-link" href="#start">
              View all psychologists <ArrowRight size={16} />
            </a>
          </div>
          <div className="notice">
            <ShieldCheck size={20} />
            <span>
              <strong>Development preview:</strong> These cards use mock profile
              data for interface testing. They are not real professionals and
              cannot be booked.
            </span>
          </div>
          <div className="psychologist-grid">
            {psychologists.map((person) => (
              <article className="psychologist-card" key={person.name}>
                <div
                  className="profile-avatar"
                  style={{ background: person.color }}
                >
                  {person.initials}
                </div>
                <div>
                  <span className="verified">
                    <ShieldCheck size={14} /> Mock profile · development only
                  </span>
                  <h3>{person.name}</h3>
                  <p>{person.specialty}</p>
                  <small>{person.detail}</small>
                </div>
                <button
                  className="icon-button"
                  aria-label={`View ${person.name} profile`}
                >
                  <ArrowRight size={17} />
                </button>
              </article>
            ))}
          </div>
        </section>

        <section className="trust-section">
          <div>
            <p className="eyebrow eyebrow-light">
              Trust is built into the foundation
            </p>
            <h2>A calmer way to look for care.</h2>
            <p>
              Privacy, verification and clear expectations are part of every
              step—from your first visit to your ongoing conversations.
            </p>
          </div>
          <div className="trust-points">
            <span>
              <Check /> Identity and credential review
            </span>
            <span>
              <Check /> Sensitive information protected
            </span>
            <span>
              <Check /> Clear safety boundaries
            </span>
            <span>
              <Check /> Patient choice respected
            </span>
          </div>
        </section>

        <section className="section stories-section">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow">A wider perspective</p>
              <h2>
                Stories from the <em>community.</em>
              </h2>
            </div>
            <div className="carousel-controls">
              <button
                className="icon-button"
                aria-label="Previous story"
                onClick={() =>
                  setStoryIndex(
                    (storyIndex - 1 + stories.length) % stories.length,
                  )
                }
              >
                <ArrowRight className="arrow-left" size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Next story"
                onClick={() => setStoryIndex((storyIndex + 1) % stories.length)}
              >
                <ArrowRight size={18} />
              </button>
            </div>
          </div>
          <div className="notice">
            <Sparkles size={18} />
            <span>
              <strong>Development mock stories:</strong> Names and quotes are
              placeholders for interface testing.
            </span>
          </div>
          <article className="story-card">
            <div className="story-person">
              <div
                className="profile-avatar"
                style={{ background: story.color }}
              >
                {story.initials}
              </div>
              <div>
                <h3>{story.name}</h3>
                <p>{story.role}</p>
              </div>
            </div>
            <blockquote>“{story.quote}”</blockquote>
            <div className="story-dots" aria-label="Story navigation">
              {stories.map((item, index) => (
                <button
                  key={item.name}
                  aria-label={`Go to story ${index + 1}`}
                  className={index === storyIndex ? "active" : ""}
                  onClick={() => setStoryIndex(index)}
                />
              ))}
            </div>
          </article>
        </section>

        <section className="cta-section" id="for-psychologists">
          <div>
            <p className="eyebrow eyebrow-light">Your next perspective</p>
            <h2>Care has room to grow.</h2>
            <p>
              Whether you are seeking support or offering it, PERSPECTIVES is
              built around meaningful human connection.
            </p>
          </div>
          <div className="cta-actions">
            <div
              className="role-tabs"
              role="tablist"
              aria-label="Choose your path"
            >
              <button
                role="tab"
                aria-selected={role === "patient"}
                className={role === "patient" ? "active" : ""}
                onClick={() => setRole("patient")}
              >
                I’m seeking support
              </button>
              <button
                role="tab"
                aria-selected={role === "psychologist"}
                className={role === "psychologist" ? "active" : ""}
                onClick={() => setRole("psychologist")}
              >
                I’m a psychologist
              </button>
            </div>
            <a
              className="button button-light"
              href={
                role === "patient" ? "#psychologists" : "#for-psychologists"
              }
            >
              {role === "patient"
                ? "Find a Psychologist"
                : "Join as a Psychologist"}{" "}
              <ArrowRight size={17} />
            </a>
          </div>
        </section>

        <section className="safety-section section" id="safety">
          <div className="safety-icon">
            <HeartHandshake size={25} />
          </div>
          <div>
            <p className="eyebrow">Please know</p>
            <h2>
              PERSPECTIVES is <em>not</em> an emergency service.
            </h2>
            <p>
              If you or someone else is in immediate danger, experiencing a
              medical emergency or at risk of harm, contact local emergency
              services, a crisis service or a trusted person immediately.
            </p>
          </div>
          <a className="text-link" href="#crisis-resources">
            Crisis resources <ArrowRight size={16} />
          </a>
        </section>

        <section className="section faq-section" id="faq">
          <div className="section-intro">
            <p className="eyebrow">Questions, answered</p>
            <h2>
              Clarity before <em>you begin.</em>
            </h2>
          </div>
          <div className="faq-list">
            {faqs.map(([question, answer], index) => {
              const open = activeFaq === index;
              return (
                <div className="faq-item" key={question}>
                  <button
                    className="faq-question"
                    aria-expanded={open}
                    onClick={() => setActiveFaq(open ? null : index)}
                  >
                    {question}
                    <ChevronDown className={open ? "is-open" : ""} size={19} />
                  </button>
                  <p
                    data-testid={
                      index === 2 ? "faq-emergency-answer" : undefined
                    }
                    hidden={!open}
                  >
                    {answer}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div>
          <a className="brand" href="#top">
            <Logo />
          </a>
          <p>Professional care, with room for faith.</p>
        </div>
        <div className="footer-links">
          <a href="#privacy">Privacy</a>
          <a href="#safety">Safety</a>
          <a href="#resources">Resources</a>
          <a href="#contact">Contact</a>
        </div>
        <p className="footer-note">
          © 2026 PERSPECTIVES. Not an emergency service.
        </p>
      </footer>
    </div>
  );
}

function LockIcon() {
  return <ShieldCheck size={17} />;
}

function PublicHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  return (
    <header className="site-header public-header">
      <Link to="/" className="brand" onClick={closeMenu}>
        <Logo />
      </Link>
      <button
        className="menu-toggle"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X /> : <Menu />}
      </button>
      <nav
        className={menuOpen ? "main-nav is-open" : "main-nav"}
        aria-label="Main navigation"
      >
        <Link to="/about" onClick={closeMenu}>
          About
        </Link>
        <Link to="/how-it-works" onClick={closeMenu}>
          How it works
        </Link>
        <Link to="/psychologists" onClick={closeMenu}>
          Psychologists
        </Link>
        <Link to="/resources" onClick={closeMenu}>
          Resources
        </Link>
        <Link to="/safety" onClick={closeMenu}>
          Safety
        </Link>
        <ThemeToggle />
        <NotificationBell />
        <Link className="nav-login" to="/login" onClick={closeMenu}>
          Sign in
        </Link>
        <Link
          className="button button-small"
          to="/register"
          onClick={closeMenu}
        >
          Get started <ArrowRight size={15} />
        </Link>
      </nav>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="site-footer public-footer">
      <div>
        <Link className="brand" to="/">
          <Logo />
        </Link>
        <p>Professional care, with room for faith.</p>
      </div>
      <div className="footer-links">
        <Link to="/about">About</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/safety">Safety</Link>
        <Link to="/contact">Contact</Link>
      </div>
      <p className="footer-note">
        © 2026 PERSPECTIVES. Not an emergency service.
      </p>
    </footer>
  );
}

function NotificationsPage() {
  return (
    <div className="page-shell">
      <PublicHeader />
      <NotificationCenter />
      <PublicFooter />
    </div>
  );
}

function PublicSafetyLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      {children}
      <PublicFooter />
    </div>
  );
}

type PageContent = {
  eyebrow: string;
  title: string;
  description: string;
  action?: string;
};

const pageContent: Record<string, PageContent> = {
  about: {
    eyebrow: "About PERSPECTIVES",
    title: "Care with context.",
    description:
      "PERSPECTIVES helps people find professional mental-health support from people who understand that faith, identity and lived experience can be part of the conversation.",
  },
  "how-it-works": {
    eyebrow: "How it works",
    title: "A clear first step.",
    description:
      "From sharing what you need to finding a professional fit, PERSPECTIVES keeps the path understandable, private and centered on your choices.",
  },
  resources: {
    eyebrow: "Resources",
    title: "Resources for your next step.",
    description:
      "Explore practical mental-health education, faith-sensitive reflections and safety information designed to support—not replace—professional care.",
  },
  psychologists: {
    eyebrow: "Psychologists",
    title: "Find a thoughtful professional fit.",
    description:
      "Browse professional profiles after credential review. Compare qualifications, specialties, languages, session options and faith compatibility before deciding whether to request contact.",
  },
  safety: {
    eyebrow: "Safety & boundaries",
    title: "Care with clear boundaries.",
    description:
      "Your safety matters. PERSPECTIVES is designed for professional support and is not an emergency service.",
  },
  contact: {
    eyebrow: "Contact",
    title: "We’re here to listen.",
    description:
      "Questions about the platform, accessibility or professional verification? Send a note to the PERSPECTIVES team.",
  },
  login: {
    eyebrow: "Welcome back",
    title: "Continue your perspective.",
    description: "Sign in to continue to your PERSPECTIVES account.",
  },
  register: {
    eyebrow: "Start gently",
    title: "Create your perspective.",
    description:
      "Create a private account to begin exploring professional support at your own pace.",
  },
  "join-as-psychologist": {
    eyebrow: "For psychologists",
    title: "Join your practice with care.",
    description:
      "Share your professional story in steps. Every application is reviewed before a profile can appear publicly.",
  },
  faq: {
    eyebrow: "Questions, answered",
    title: "Clarity before you begin.",
    description:
      "Learn how professional care, optional faith integration and safety boundaries come together on PERSPECTIVES.",
  },
};

function NotFoundPage() {
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      <main className="page-main">
        <UiState
          kind="empty"
          title="This page could not be found"
          description="The address may have changed. Return to the homepage or explore psychologists."
          action={
            <div className="status-page-actions">
              <Link className="button" to="/">
                Back to homepage
              </Link>
              <Link className="button button-secondary" to="/psychologists">
                Explore psychologists
              </Link>
            </div>
          }
        />
      </main>
      <PublicFooter />
    </div>
  );
}

function StaticPage({ page }: { page: string }) {
  const content = pageContent[page];
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      <main className="page-main">
        <section className="page-hero">
          <p className="eyebrow">{content.eyebrow}</p>
          <h1>{content.title}</h1>
          <p>{content.description}</p>
          {page === "safety" && (
            <div className="notice notice-coral">
              <HeartHandshake size={20} />
              <span>
                <strong>Immediate danger?</strong> Contact your local emergency
                service, crisis service or a trusted person now.
              </span>
            </div>
          )}
        </section>
        {page === "psychologists" ? (
          <PsychologistsPage />
        ) : page === "join-as-psychologist" ? (
          <PsychologistOnboardingPage />
        ) : page === "login" || page === "register" ? (
          <AuthPage mode={page} />
        ) : (
          <ContentBlocks page={page} />
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

const psychologistWizardSteps = [
  "Account creation",
  "Personal information",
  "Professional information",
  "Qualifications",
  "Specializations",
  "Registration/license",
  "Experience",
  "Languages",
  "Faith compatibility",
  "Verification documents",
  "Review application",
  "Submit application",
];

type PsychologistWizardData = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  country: string;
  professionalTitle: string;
  qualifications: string;
  institution: string;
  degree: string;
  specializations: string;
  yearsOfExperience: string;
  languages: string;
  biography: string;
  licenseNumber: string;
  licensingOrganization: string;
  sessionTypes: string;
  pricing: string;
  availabilityPreferences: string;
  faithCompatibility: string;
  faithIntegrationApproach: string;
  verificationDocuments: string;
  termsConsent: boolean;
  privacyConsent: boolean;
  verificationAgreement: boolean;
};

const initialPsychologistWizardData: PsychologistWizardData = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
  country: "",
  professionalTitle: "",
  qualifications: "",
  institution: "",
  degree: "",
  specializations: "",
  yearsOfExperience: "",
  languages: "",
  biography: "",
  licenseNumber: "",
  licensingOrganization: "",
  sessionTypes: "",
  pricing: "",
  availabilityPreferences: "",
  faithCompatibility: "",
  faithIntegrationApproach: "",
  verificationDocuments: "",
  termsConsent: false,
  privacyConsent: false,
  verificationAgreement: false,
};

function PsychologistOnboardingPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [data, setData] = useState(initialPsychologistWizardData);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [verificationFile, setVerificationFile] = useState<File | null>(null);

  const update = (
    field: keyof PsychologistWizardData,
    value: string | boolean,
  ) => setData((current) => ({ ...current, [field]: value }));

  const input = (
    field: keyof PsychologistWizardData,
    label: string,
    type = "text",
  ) => (
    <label>
      {label}
      <input
        required
        type={type}
        value={String(data[field])}
        onChange={(event) => update(field, event.target.value)}
      />
    </label>
  );

  const textArea = (
    field: keyof PsychologistWizardData,
    label: string,
    hint?: string,
  ) => (
    <label className="wizard-full">
      {label}
      {hint && <small>{hint}</small>}
      <textarea
        required
        value={String(data[field])}
        onChange={(event) => update(field, event.target.value)}
      />
    </label>
  );

  const submitApplication = async () => {
    setSaving(true);
    setError(null);
    try {
      if (!verificationFile) {
        throw new Error(
          "Please choose a verification document before submitting.",
        );
      }
      const registration = {
        name: data.name,
        email: data.email,
        password: data.password,
        confirmPassword: data.confirmPassword,
        professionalTitle: data.professionalTitle,
        country: data.country,
        licenseInformation: data.licenseNumber,
        specializations: data.specializations
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        yearsOfExperience: Number(data.yearsOfExperience),
        faithCompatibility: data.faithCompatibility,
        termsConsent: data.termsConsent,
        privacyConsent: data.privacyConsent,
        verificationAgreement: data.verificationAgreement,
      };
      const currentResponse = await fetch(`${apiBase}/api/auth/me`, {
        credentials: "include",
      });
      let authenticatedAsPsychologist = false;
      if (currentResponse.ok) {
        const current = (await currentResponse.json().catch(() => ({}))) as {
          user?: { role?: string };
        };
        if (current.user?.role !== "psychologist") {
          throw new Error(
            "Sign out, then continue with a psychologist account.",
          );
        }
        authenticatedAsPsychologist = true;
      }
      if (!authenticatedAsPsychologist) {
        const registerResponse = await fetch(
          `${apiBase}/api/auth/register/psychologist`,
          {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(registration),
          },
        );
        if (!registerResponse.ok) {
          const registrationError = (await registerResponse
            .json()
            .catch(() => ({}))) as {
            message?: string;
            fields?: Record<string, string[]>;
          };
          if (registerResponse.status === 409) {
            const loginResponse = await fetch(`${apiBase}/api/auth/login`, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                email: data.email,
                password: data.password,
              }),
            });
            const loginResult = (await loginResponse
              .json()
              .catch(() => ({}))) as {
              user?: { role?: string };
              message?: string;
            };
            if (
              !loginResponse.ok ||
              loginResult.user?.role !== "psychologist"
            ) {
              throw new Error(
                "An account already exists for this email. Sign in with its password to continue the application.",
              );
            }
          } else {
            const fieldMessages = Object.values(
              registrationError.fields ?? {},
            ).flat();
            throw new Error(
              fieldMessages.length
                ? fieldMessages.join(" ")
                : (registrationError.message ??
                    "Please check the account details and try again."),
            );
          }
        }
      }

      const documentData = new FormData();
      documentData.append(
        "credentialType",
        "Professional verification document",
      );
      documentData.append("document", verificationFile);
      const documentResponse = await fetch(
        `${apiBase}/api/psychologist/documents`,
        { method: "POST", credentials: "include", body: documentData },
      );
      const documentBody = (await documentResponse
        .json()
        .catch(() => null)) as {
        document?: { id?: string };
        message?: string;
      } | null;
      if (!documentResponse.ok || !documentBody?.document?.id) {
        throw new Error(
          documentBody?.message ??
            "Your verification document could not be submitted.",
        );
      }

      const applicationResponse = await fetch(
        `${apiBase}/api/psychologist/application`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            professionalTitle: data.professionalTitle,
            qualifications: [
              {
                qualification: data.qualifications,
                institution: data.institution,
                degree: data.degree,
              },
            ],
            specializations: data.specializations
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            yearsOfExperience: Number(data.yearsOfExperience),
            languages: data.languages
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            biography: data.biography,
            licenseNumber: data.licenseNumber,
            licensingOrganization: data.licensingOrganization,
            country: data.country,
            sessionTypes: data.sessionTypes
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            pricing: {
              currency: "USD",
              amount: Number(data.pricing) || 0,
              interval: "session",
            },
            availabilityPreferences: data.availabilityPreferences
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            faithCompatibility: data.faithCompatibility,
            faithIntegrationApproach: data.faithIntegrationApproach,
            verificationDocumentIds: [documentBody.document.id],
          }),
        },
      );
      if (!applicationResponse.ok) {
        const body = (await applicationResponse.json().catch(() => null)) as {
          message?: string;
          fields?: Record<string, string[]>;
        } | null;
        const fieldMessages = Object.values(body?.fields ?? {}).flat();
        throw new Error(
          fieldMessages.length
            ? fieldMessages.join(" ")
            : (body?.message ??
                "Your account was created, but the application could not be submitted."),
        );
      }
      navigate("/psychologist/application", { replace: true });
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Unable to submit application.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="onboarding-layout">
      <aside className="wizard-progress" aria-label="Application progress">
        <p className="eyebrow">Professional application</p>
        <h2>One thoughtful step at a time.</h2>
        <ol>
          {psychologistWizardSteps.map((label, index) => (
            <li
              className={
                index === step ? "active" : index < step ? "complete" : ""
              }
              key={label}
            >
              <span>{index < step ? "✓" : index + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      </aside>
      <form
        noValidate
        className="form-card wizard-card"
        onSubmit={(event) => {
          event.preventDefault();
          if (!event.currentTarget.reportValidity()) return;
          if (step < 11) setStep((current) => current + 1);
          else void submitApplication();
        }}
      >
        <div className="wizard-heading">
          <p className="eyebrow">Step {step + 1} of 12</p>
          <h2>{psychologistWizardSteps[step]}</h2>
          <p>
            Required information is used for professional review and kept
            private.
          </p>
        </div>
        {step === 0 && (
          <div className="form-grid">
            {input("name", "Full name")}
            {input("email", "Professional email", "email")}
            {input("password", "Password", "password")}
            {input("confirmPassword", "Confirm password", "password")}
          </div>
        )}
        {step === 1 && (
          <div className="form-grid">
            <label>
              Country or region
              <select
                required
                value={data.country}
                onChange={(event) => update("country", event.target.value)}
              >
                <option value="">Select a country</option>
                <option value="US">United States</option>
                <option value="CA">Canada</option>
                <option value="GB">United Kingdom</option>
                <option value="NG">Nigeria</option>
                <option value="GH">Ghana</option>
                <option value="KE">Kenya</option>
                <option value="ZA">South Africa</option>
                <option value="AU">Australia</option>
              </select>
            </label>
            {input("professionalTitle", "Professional title")}
          </div>
        )}
        {step === 2 && (
          <div className="form-grid">
            {input("professionalTitle", "Professional title")}
            {input("sessionTypes", "Session types", "text")}
            {textArea(
              "biography",
              "Professional biography",
              "A concise, patient-friendly introduction.",
            )}
          </div>
        )}
        {step === 3 && (
          <div className="form-grid">
            {input("qualifications", "Qualification")}
            {input("institution", "Institution")}
            {input("degree", "Degree")}
          </div>
        )}
        {step === 4 && (
          <div className="form-grid">
            {textArea(
              "specializations",
              "Specializations",
              "Separate multiple areas with commas.",
            )}
          </div>
        )}
        {step === 5 && (
          <div className="form-grid">
            {input("licenseNumber", "License or registration number")}
            {input("licensingOrganization", "Licensing organization")}
          </div>
        )}
        {step === 6 && (
          <div className="form-grid">
            {input("yearsOfExperience", "Years of experience", "number")}
            {input("pricing", "Session price in USD", "number")}
            {textArea(
              "availabilityPreferences",
              "Availability preferences",
              "Separate times or days with commas.",
            )}
          </div>
        )}
        {step === 7 && (
          <div className="form-grid">
            {textArea(
              "languages",
              "Languages",
              "Separate languages with commas.",
            )}
          </div>
        )}
        {step === 8 && (
          <div className="form-grid">
            <label>
              Christian faith compatibility
              <select
                required
                value={data.faithCompatibility}
                onChange={(event) =>
                  update("faithCompatibility", event.target.value)
                }
              >
                <option value="">Select an approach</option>
                <option value="open-to-discussion">Open to discussion</option>
                <option value="faith-integrated">Faith-integrated</option>
                <option value="prefer-not">Prefer not to include faith</option>
              </select>
            </label>
            {textArea(
              "faithIntegrationApproach",
              "Faith integration approach",
              "Explain how faith is optional and patient-led in your care.",
            )}
          </div>
        )}
        {step === 9 && (
          <div className="form-grid">
            <label className="wizard-full">
              Verification document
              <small>
                PDF, JPG or PNG only. Maximum size: 10 MB. This document is
                private and reviewed only by authorized administrators.
              </small>
              <input
                required
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(event) =>
                  setVerificationFile(event.target.files?.[0] ?? null)
                }
              />
            </label>
          </div>
        )}
        {step === 10 && (
          <div className="review-list">
            <p>
              <strong>{data.name || "Your name"}</strong> ·{" "}
              {data.professionalTitle || "Professional title"}
            </p>
            <p>{data.specializations || "Specializations not yet added"}</p>
            <p>{data.licenseNumber || "License details not yet added"}</p>
            <p>
              {verificationFile?.name || "Verification document not yet added"}
            </p>
            <div className="notice">
              <ShieldCheck size={18} />
              <span>
                Review your details carefully. Submission starts a manual
                review; it does not create a verified public profile.
              </span>
            </div>
          </div>
        )}
        {step === 11 && (
          <div className="form-grid">
            <label className="check-row">
              <input
                type="checkbox"
                required
                checked={data.termsConsent}
                onChange={(event) =>
                  update("termsConsent", event.target.checked)
                }
              />{" "}
              I agree to the terms of professional participation.
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                required
                checked={data.privacyConsent}
                onChange={(event) =>
                  update("privacyConsent", event.target.checked)
                }
              />{" "}
              I consent to the privacy notice.
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                required
                checked={data.verificationAgreement}
                onChange={(event) =>
                  update("verificationAgreement", event.target.checked)
                }
              />{" "}
              I confirm the information and documents are accurate.
            </label>
          </div>
        )}
        {error && (
          <p className="form-status" role="alert">
            {error}
          </p>
        )}
        <div className="wizard-actions">
          {step > 0 && (
            <button
              className="button button-ghost"
              type="button"
              onClick={() => setStep((current) => current - 1)}
            >
              Back
            </button>
          )}
          <button className="button" type="submit" disabled={saving}>
            {saving
              ? "Submitting…"
              : step === 11
                ? "Submit application"
                : "Next step"}
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </section>
  );
}

function PsychologistApplicationPage() {
  const [status, setStatus] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("");
  useEffect(() => {
    let active = true;
    void fetch(`${apiBase}/api/psychologist/application`, {
      credentials: "include",
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as {
          application?: { status?: string };
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            body.message ??
              (response.status === 404
                ? "No application has been submitted yet."
                : "Sign in as a psychologist to view your application."),
          );
        if (active) {
          setApplicationStatus(body.application?.status ?? "pending");
          setStatus("");
        }
      })
      .catch((error: unknown) => {
        if (active)
          setStatus(
            error instanceof Error
              ? error.message
              : "Unable to load your application.",
          );
      });
    return () => {
      active = false;
    };
  }, []);
  const normalized = applicationStatus.replaceAll("_", " ");
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      <main className="page-main">
        <section className="form-card status-card" aria-live="polite">
          <p className="eyebrow">Professional application</p>
          <h1>
            {status
              ? "Application status"
              : applicationStatus === "verified"
                ? "Your profile is verified."
                : "Your application is under review."}
          </h1>
          {status ? (
            <p role="alert">{status}</p>
          ) : (
            <>
              <span className="status-pill">{normalized || "checking"}</span>
              <p>
                {applicationStatus === "verified"
                  ? "Your verified profile can be discovered by patients."
                  : "An administrator will review your information and credentials. Your profile will not appear in the public directory until it is approved."}
              </p>
            </>
          )}
          <div className="status-page-actions">
            <Link
              className="button button-secondary"
              to="/join-as-psychologist"
            >
              Review application
            </Link>
            <Link className="text-link" to="/psychologist/appointments">
              Appointments
            </Link>
            <Link className="text-link" to="/psychologist/requests">
              Message requests
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function PsychologistNav() {
  return (
    <nav className="patient-nav" aria-label="Psychologist navigation">
      <NavLink to="/psychologist/dashboard">Dashboard</NavLink>
      <NavLink to="/psychologist/application">Application</NavLink>
      <NavLink to="/psychologist/profile">Public profile</NavLink>
      <NavLink to="/psychologist/requests">Message requests</NavLink>
      <NavLink to="/psychologist/messages">Messages</NavLink>
      <NavLink to="/psychologist/appointments">Appointments</NavLink>
      <NavLink to="/psychologist/availability">Availability</NavLink>
      <NavLink to="/psychologist/earnings">Earnings</NavLink>
    </nav>
  );
}

function PsychologistAccessGate({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [state, setState] = useState<
    "checking" | "allowed" | "signed-out" | "wrong-role"
  >("checking");
  useEffect(() => {
    let active = true;
    void fetch(`${apiBase}/api/auth/me`, { credentials: "include" })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as {
          user?: { role?: string };
        };
        if (!active) return;
        if (response.status === 401) setState("signed-out");
        else if (response.ok && body.user?.role === "psychologist")
          setState("allowed");
        else setState("wrong-role");
      })
      .catch(() => {
        if (active) setState("signed-out");
      });
    return () => {
      active = false;
    };
  }, []);
  if (state === "allowed") return children;
  if (state === "checking")
    return (
      <main className="page-main">
        <p role="status">Checking your professional account…</p>
      </main>
    );
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      <main className="page-main">
        <section className="form-card status-card">
          <p className="eyebrow">Psychologist workspace</p>
          <h1>
            {state === "wrong-role"
              ? "Switch to your psychologist account."
              : "Sign in to continue."}
          </h1>
          <p>
            {state === "wrong-role"
              ? "The current session belongs to another account type. Sign out, then sign in with the psychologist account used for your application."
              : "Sign in with the psychologist account connected to your professional application."}
          </p>
          <div className="status-page-actions">
            {state === "wrong-role" ? (
              <button
                className="button"
                type="button"
                onClick={async () => {
                  await fetch(`${apiBase}/api/auth/logout`, {
                    method: "POST",
                    credentials: "include",
                  });
                  navigate("/login", { replace: true });
                }}
              >
                Sign out and switch accounts
              </button>
            ) : (
              <Link className="button" to="/login">
                Sign in
              </Link>
            )}
            <Link className="text-link" to="/join-as-psychologist">
              Psychologist registration
            </Link>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function PsychologistDashboardPage() {
  const [requests, setRequests] = useState<
    Array<{
      id: string;
      status: string;
      createdAt?: string;
      patientName?: string;
      introduction?: string;
    }>
  >([]);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/message-requests`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as {
          requests?: typeof requests;
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            body.message ??
              "Sign in with your psychologist account to view your dashboard.",
          );
        setRequests(body.requests ?? []);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setMessage(
            reason instanceof Error
              ? reason.message
              : "Unable to load the dashboard.",
          );
      });
    return () => controller.abort();
  }, []);
  const pendingCount = requests.filter(
    (item) => item.status === "pending",
  ).length;
  return (
    <div className="site-shell page-shell patient-shell">
      <PublicHeader />
      <main className="page-main">
        <PsychologistNav />
        <section className="page-hero">
          <p className="eyebrow">Psychologist workspace</p>
          <h1>Your practice space.</h1>
          <p>
            Review patient contact requests, keep your public profile current,
            and manage your schedule.
          </p>
        </section>
        {message && (
          <div className="notice" role="alert">
            {message}
          </div>
        )}
        <section className="dashboard-grid">
          <article className="content-card">
            <p className="eyebrow">Patient contact</p>
            <h2>
              {pendingCount} pending message{" "}
              {pendingCount === 1 ? "request" : "requests"}
            </h2>
            <p>
              Requests include only the patient’s optional introduction, not
              their private intake.
            </p>
            <Link className="button" to="/psychologist/requests">
              Open requests <ArrowRight size={16} />
            </Link>
          </article>
          <article className="content-card">
            <p className="eyebrow">Professional profile</p>
            <h2>Share your approach</h2>
            <p>
              Update your biography or add a general motivational reflection.
              Your profile is public only after verification.
            </p>
            <Link className="button-secondary" to="/psychologist/profile">
              Edit public bio
            </Link>
          </article>
        </section>
        <section
          className="appointment-list"
          aria-label="Recent patient message requests"
        >
          <div className="directory-results-heading">
            <h2>Recent message requests</h2>
            <Link className="text-link" to="/psychologist/requests">
              View all
            </Link>
          </div>
          {!requests.length && !message && (
            <p>
              No message requests yet. Requests appear after a patient completes
              onboarding and intake and your profile is verified.
            </p>
          )}
          {requests.slice(0, 5).map((item) => (
            <article
              className="content-card message-request-card"
              key={item.id}
            >
              <p className="eyebrow">{item.status.replaceAll("_", " ")}</p>
              <h3>{item.patientName || "Patient"}</h3>
              {item.createdAt && (
                <p>{new Date(item.createdAt).toLocaleString()}</p>
              )}
              {item.introduction && (
                <p className="message-request-introduction">
                  {item.introduction}
                </p>
              )}
              {item.status === "pending" && (
                <Link className="button" to="/psychologist/requests">
                  Review request <ArrowRight size={16} />
                </Link>
              )}
              {item.status === "accepted" && (
                <Link className="button-secondary" to="/psychologist/messages">
                  Open messages
                </Link>
              )}
            </article>
          ))}
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

function PsychologistMessageRequestsPage() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<
    Array<{
      id: string;
      status: string;
      createdAt?: string;
      patientName?: string;
      introduction?: string;
      conversationId?: string;
    }>
  >([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/message-requests`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as {
          requests?: typeof requests;
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            response.status === 403
              ? "Sign in with a psychologist account to review contact requests."
              : (body.message ?? "Unable to load contact requests."),
          );
        setRequests(body.requests ?? []);
        setMessage("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setMessage(
            reason instanceof Error
              ? reason.message
              : "Unable to load contact requests.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  async function respond(id: string, action: "accept" | "decline") {
    const response = await fetch(
      `${apiBase}/api/message-requests/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      },
    );
    const body = (await response.json().catch(() => ({}))) as {
      request?: (typeof requests)[number];
      message?: string;
      conversationId?: string;
    };
    if (!response.ok) {
      setMessage(body.message ?? "Unable to update this request.");
      return;
    }
    setRequests((current) =>
      current.map((item) =>
        item.id === id
          ? (body.request ?? {
              ...item,
              status: action === "accept" ? "accepted" : "declined",
            })
          : item,
      ),
    );
    setMessage(
      action === "accept"
        ? "Request accepted. A private conversation is ready."
        : "Request declined.",
    );
    if (action === "accept" && body.conversationId)
      navigate("/psychologist/messages");
  }

  return (
    <div className="site-shell page-shell patient-shell">
      <PublicHeader />
      <main className="page-main">
        <PsychologistNav />
        <section className="page-hero">
          <p className="eyebrow">Patient contact</p>
          <h1>Message requests.</h1>
          <p>
            Review a brief introduction before opening a private conversation.
            Patient intake information is not included here.
          </p>
        </section>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {loading && <p role="status">Loading requests…</p>}
        {!loading && !requests.length && !message && (
          <section className="content-card directory-empty">
            <h2>No message requests yet</h2>
            <p>
              New requests from patients who completed onboarding and intake
              will appear here after your professional profile is verified.
            </p>
          </section>
        )}
        <section
          className="appointment-list"
          aria-label="Patient message requests"
        >
          {requests.map((item) => (
            <article
              className="content-card message-request-card"
              key={item.id}
            >
              <p className="eyebrow">{item.status.replaceAll("_", " ")}</p>
              <h2>{item.patientName || "Patient"}</h2>
              {item.createdAt && (
                <p>Received {new Date(item.createdAt).toLocaleString()}</p>
              )}
              {item.introduction && (
                <p className="message-request-introduction">
                  {item.introduction}
                </p>
              )}
              {item.status === "pending" && (
                <div className="appointment-actions">
                  <button
                    className="button"
                    type="button"
                    onClick={() => void respond(item.id, "accept")}
                  >
                    Accept request
                  </button>
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() => void respond(item.id, "decline")}
                  >
                    Decline
                  </button>
                </div>
              )}
              {item.status === "accepted" && (
                <Link className="button" to="/psychologist/messages">
                  Open messages <ArrowRight size={16} />
                </Link>
              )}
            </article>
          ))}
        </section>
        <button
          className="button-secondary"
          type="button"
          onClick={() => {
            setLoading(true);
            setReload((value) => value + 1);
          }}
        >
          Refresh requests
        </button>
      </main>
      <PublicFooter />
    </div>
  );
}

function PsychologistProfileEditorPage() {
  const [profile, setProfile] = useState<{
    displayName?: string;
    professionalTitle?: string;
    bio?: string;
    specializations?: string[];
    languages?: string[];
    verificationStatus?: string;
  }>({});
  const [status, setStatus] = useState("Loading your professional profile…");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/psychologist/profile`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as {
          profile?: typeof profile;
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            body.message ?? "Sign in as a psychologist to edit your profile.",
          );
        setProfile(body.profile ?? {});
        setStatus("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setStatus(
            reason instanceof Error
              ? reason.message
              : "Unable to load your profile.",
          );
      });
    return () => controller.abort();
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${apiBase}/api/psychologist/profile`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(String(form.get("displayName") ?? "").trim()
          ? { displayName: String(form.get("displayName")).trim() }
          : {}),
        bio: String(form.get("bio") ?? "").trim(),
      }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      profile?: typeof profile;
      message?: string;
    };
    setSaving(false);
    if (!response.ok) {
      setStatus(body.message ?? "Unable to save profile.");
      return;
    }
    setProfile(body.profile ?? profile);
    setStatus("Your public profile has been updated.");
  }

  return (
    <div className="site-shell page-shell patient-shell">
      <PublicHeader />
      <main className="page-main">
        <PsychologistNav />
        <section className="page-hero">
          <p className="eyebrow">Your professional presence</p>
          <h1>Share your approach.</h1>
          <p>
            Your profile is visible in discovery only after an administrator
            verifies your professional application.
          </p>
        </section>
        {profile.verificationStatus &&
          profile.verificationStatus !== "verified" && (
            <div className="notice">
              Your profile is not public while verification is{" "}
              {profile.verificationStatus.replaceAll("_", " ")}.
            </div>
          )}
        <form
          className="form-card psychologist-profile-editor"
          onSubmit={(event) => void saveProfile(event)}
        >
          <label>
            Display name
            <input
              name="displayName"
              value={profile.displayName ?? ""}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  displayName: event.target.value,
                }))
              }
              minLength={2}
              maxLength={120}
              required
            />
          </label>
          <label>
            Professional title
            <input value={profile.professionalTitle ?? ""} readOnly />
          </label>
          <label>
            Specializations
            <input value={profile.specializations?.join(", ") ?? ""} readOnly />
          </label>
          <label>
            Languages
            <input value={profile.languages?.join(", ") ?? ""} readOnly />
          </label>
          <label className="wizard-full">
            Professional biography and reflections
            <textarea
              name="bio"
              value={profile.bio ?? ""}
              onChange={(event) =>
                setProfile((current) => ({
                  ...current,
                  bio: event.target.value,
                }))
              }
              maxLength={4000}
              rows={8}
              placeholder="Share your professional approach, areas of focus, or a brief encouraging reflection. Avoid identifiable patient stories."
            />
          </label>
          <p className="form-help">
            Keep this public bio professional and general. Do not include
            patient stories, identifying details, or clinical advice directed at
            a specific person.
          </p>
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save public profile"}
          </button>
          {status && (
            <p className="form-status" role="status">
              {status}
            </p>
          )}
        </form>
      </main>
      <PublicFooter />
    </div>
  );
}

function ContentBlocks({ page }: { page: string }) {
  if (page === "safety")
    return (
      <section className="page-grid">
        <article className="content-card">
          <ShieldCheck size={22} />
          <h2>Professional boundaries protect people.</h2>
          <p>
            PERSPECTIVES does not diagnose, prescribe, guarantee outcomes or
            present faith resources as a replacement for psychological, medical
            or emergency care.
          </p>
        </article>
        <article className="content-card">
          <HeartHandshake size={22} />
          <h2>Privacy is part of care.</h2>
          <p>
            We are building least-privilege access, clear consent choices and
            safeguards for sensitive mental-health information.
          </p>
        </article>
      </section>
    );
  if (page === "resources")
    return (
      <section className="page-grid">
        <article className="content-card">
          <Sparkles size={22} />
          <h2>Practical mental-health education</h2>
          <p>
            Development content will cover support preferences, preparing for a
            first appointment and questions to ask a professional.
          </p>
        </article>
        <article className="content-card">
          <HeartHandshake size={22} />
          <h2>Faith resources, thoughtfully offered</h2>
          <p>
            Scripture and Christian reflection may complement care when
            welcomed. They never replace professional treatment.
          </p>
        </article>
      </section>
    );
  if (page === "how-it-works")
    return (
      <section className="page-grid">
        <article className="content-card">
          <span className="step-number">01</span>
          <h2>Share what you need</h2>
          <p>
            Tell us what kind of support you are looking for, at your own pace.
          </p>
        </article>
        <article className="content-card">
          <span className="step-number">02</span>
          <h2>Review verified profiles</h2>
          <p>
            Compare specialties, availability and compatibility preferences.
          </p>
        </article>
        <article className="content-card">
          <span className="step-number">03</span>
          <h2>Choose your next step</h2>
          <p>Request an appointment when the fit feels right.</p>
        </article>
      </section>
    );
  if (page === "faq")
    return (
      <section className="page-grid">
        {faqs.map(([question, answer]) => (
          <article className="content-card" key={question}>
            <h2>{question}</h2>
            <p>{answer}</p>
          </article>
        ))}
      </section>
    );
  return (
    <section className="page-grid">
      <article className="content-card">
        <Users size={22} />
        <h2>A whole-person lens</h2>
        <p>
          Good care makes room for the person behind the concern, including
          culture, values and faith when relevant.
        </p>
      </article>
      <article className="content-card">
        <ShieldCheck size={22} />
        <h2>Built around trust</h2>
        <p>
          We are creating a professional, private platform with verification and
          clear expectations at every step.
        </p>
      </article>
    </section>
  );
}

function PsychologistsPage() {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [filters, setFilters] = useState({
    specialty: "",
    language: "",
    country: "",
    minExperience: "",
    sessionType: "",
    maxPrice: "",
    availability: "",
    faithCompatibility: "",
    sort: "relevance",
  });
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<DirectoryProfile[]>([]);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      const body = {
        search: deferredSearch,
        ...(filters.specialty ? { specialty: filters.specialty } : {}),
        ...(filters.language ? { language: filters.language } : {}),
        ...(filters.country ? { country: filters.country } : {}),
        ...(filters.minExperience
          ? { minExperience: Number(filters.minExperience) }
          : {}),
        ...(filters.sessionType ? { sessionType: filters.sessionType } : {}),
        ...(filters.maxPrice ? { maxPrice: Number(filters.maxPrice) } : {}),
        ...(filters.availability ? { availability: filters.availability } : {}),
        ...(filters.faithCompatibility
          ? { faithCompatibility: filters.faithCompatibility }
          : {}),
        sort: filters.sort,
        page,
        limit: 12,
      };
      fetch(`${apiBase}/api/psychologists/discovery`, {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
        .then(async (response) => {
          const data = await response.json().catch(() => ({}));
          if (!response.ok)
            throw new Error(
              data.message ?? "We could not load psychologist profiles.",
            );
          setResults(data.psychologists ?? []);
          setPages(data.pagination?.pages ?? 0);
          setTotal(data.pagination?.total ?? 0);
          setError("");
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted)
            setError(
              reason instanceof Error
                ? reason.message
                : "We could not load psychologist profiles.",
            );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [deferredSearch, filters, page, retry]);

  function updateFilter(name: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [name]: value }));
    setPage(1);
  }

  return (
    <section className="page-content directory-content">
      <p className="directory-intro">
        Browse professional profiles that have completed PERSPECTIVES
        verification. Faith compatibility is optional and you decide whether it
        belongs in your care.
      </p>
      <form
        className="directory-search"
        role="search"
        onSubmit={(event) => event.preventDefault()}
      >
        <label className="directory-query">
          <span>Search psychologists</span>
          <span className="directory-query-control">
            <Search size={19} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search psychologists"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Name, specialty, or area of support"
            />
          </span>
        </label>
        <label>
          Specialty
          <input
            value={filters.specialty}
            onChange={(event) => updateFilter("specialty", event.target.value)}
            placeholder="e.g. grief"
          />
        </label>
        <label>
          Language
          <input
            value={filters.language}
            onChange={(event) => updateFilter("language", event.target.value)}
            placeholder="e.g. English"
          />
        </label>
        <label>
          Country
          <input
            value={filters.country}
            maxLength={2}
            onChange={(event) =>
              updateFilter("country", event.target.value.toUpperCase())
            }
            placeholder="US"
          />
        </label>
        <label>
          Minimum experience
          <input
            type="number"
            min="0"
            max="100"
            value={filters.minExperience}
            onChange={(event) =>
              updateFilter("minExperience", event.target.value)
            }
            placeholder="Any"
          />
        </label>
        <label>
          Session type
          <select
            value={filters.sessionType}
            onChange={(event) =>
              updateFilter("sessionType", event.target.value)
            }
          >
            <option value="">Any session type</option>
            <option>Telehealth</option>
            <option>In person</option>
            <option>Phone</option>
          </select>
        </label>
        <label>
          Maximum price
          <input
            type="number"
            min="0"
            value={filters.maxPrice}
            onChange={(event) => updateFilter("maxPrice", event.target.value)}
            placeholder="Any price"
          />
        </label>
        <label>
          Availability
          <input
            value={filters.availability}
            onChange={(event) =>
              updateFilter("availability", event.target.value)
            }
            placeholder="e.g. weekday evenings"
          />
        </label>
        <label>
          Faith compatibility
          <select
            value={filters.faithCompatibility}
            onChange={(event) =>
              updateFilter("faithCompatibility", event.target.value)
            }
          >
            <option value="">Any preference</option>
            <option value="open-to-discussion">Open to discussing faith</option>
            <option value="patient-led">Patient-led faith integration</option>
            <option value="faith-integrated">Faith-integrated approach</option>
          </select>
        </label>
        <label>
          Sort by
          <select
            value={filters.sort}
            onChange={(event) => updateFilter("sort", event.target.value)}
          >
            <option value="relevance">Recommended</option>
            <option value="experience_desc">Most experience</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="newest">Recently added</option>
          </select>
        </label>
      </form>
      <div className="directory-results-heading">
        <h2>
          <SlidersHorizontal size={19} aria-hidden="true" /> Psychologists
        </h2>
        <p aria-live="polite">
          {loading
            ? "Searching profiles…"
            : `${total} ${total === 1 ? "profile" : "profiles"} found`}
        </p>
      </div>
      {error && (
        <div className="notice notice-coral" role="alert">
          <span>{error}</span>
          <button
            className="text-link"
            onClick={() => setRetry((current) => current + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {loading && (
        <p className="directory-feedback" role="status">
          Loading verified profiles…
        </p>
      )}
      {!loading && !error && results.length === 0 && (
        <div className="content-card directory-empty">
          <Search size={24} />
          <h2>
            {total === 0
              ? "No verified psychologists are listed yet"
              : "No matching profiles yet"}
          </h2>
          <p>
            {total === 0
              ? "Psychologist registrations stay private while credentials are under review. Once an administrator approves an application, that professional profile will appear here automatically."
              : "This directory only shows psychologists whose credentials have completed administrator review. A recently submitted application stays private while it is pending. You can try a broader search or remove filters."}
          </p>
          {total === 0 && (
            <Link
              className="button button-secondary"
              to="/join-as-psychologist"
            >
              Join as a psychologist <ArrowRight size={16} />
            </Link>
          )}
          <button
            className="text-link"
            onClick={() => {
              if (total === 0) {
                setRetry((current) => current + 1);
              } else {
                setSearch("");
                setFilters({
                  specialty: "",
                  language: "",
                  country: "",
                  minExperience: "",
                  sessionType: "",
                  maxPrice: "",
                  availability: "",
                  faithCompatibility: "",
                  sort: "relevance",
                });
                setPage(1);
              }
            }}
          >
            {total === 0 ? "Check again" : "Clear all filters"}
          </button>
        </div>
      )}
      {!loading && results.length > 0 && (
        <div className="directory-grid">
          {results.map((profile) => (
            <DirectoryCard key={profile.id} profile={profile} />
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav className="directory-pagination" aria-label="Directory pages">
          <button
            className="button button-secondary"
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            Previous
          </button>
          <span aria-live="polite">
            Page {page} of {pages}
          </span>
          <button
            className="button button-secondary"
            disabled={page >= pages || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            Next
          </button>
        </nav>
      )}
      <div className="notice directory-safety">
        <HeartHandshake size={19} />
        <span>
          PERSPECTIVES is not an emergency service. If you or someone else is in
          immediate danger, contact your local emergency service or crisis
          service.
        </span>
      </div>
    </section>
  );
}

type DirectoryProfile = {
  id: string;
  name: string;
  profileImage?: string;
  professionalTitle: string;
  verificationStatus: "verified";
  specializations?: string[];
  yearsOfExperience?: number;
  languages?: string[];
  sessionTypes?: string[];
  pricing?: { currency: string; amount: number; interval: string };
  availability?: string[];
  faithCompatibility?: string;
  country?: string;
  bio?: string;
  qualifications?: Array<{
    qualification?: string;
    institution?: string;
    degree?: string;
  }>;
};

function DirectoryCard({
  profile,
  showLink = true,
}: {
  profile: DirectoryProfile;
  showLink?: boolean;
}) {
  const initials = profile.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
  return (
    <article className="directory-card">
      <div className="directory-card-head">
        {profile.profileImage ? (
          <img
            className="directory-avatar"
            src={profile.profileImage}
            alt={`Portrait of ${profile.name}`}
            width={58}
            height={58}
            loading="lazy"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span
            className="directory-avatar directory-avatar-placeholder"
            aria-hidden="true"
          >
            {initials}
          </span>
        )}
        <div className="directory-name">
          <h3>{profile.name}</h3>
          <p>{profile.professionalTitle}</p>
        </div>
        <span className="verified directory-verified">
          <ShieldCheck size={15} /> Verified professional
        </span>
      </div>
      <p className="directory-specialties">
        {profile.specializations?.join(" · ") || "Specializations not listed"}
      </p>
      <div className="directory-facts">
        <span>{profile.yearsOfExperience ?? "—"} years’ experience</span>
        <span>{profile.languages?.join(", ") || "Languages not listed"}</span>
        <span>
          {profile.sessionTypes?.join(" · ") || "Session type not listed"}
        </span>
        <span>
          {profile.availability?.join(" · ") || "Availability on request"}
        </span>
      </div>
      <div className="directory-card-footer">
        <strong>
          {profile.pricing
            ? `${profile.pricing.currency} ${profile.pricing.amount} / ${profile.pricing.interval}`
            : "Contact for pricing"}
        </strong>
        {showLink && (
          <Link
            className="button"
            to={`/psychologists/${encodeURIComponent(profile.id)}`}
          >
            View profile <ArrowRight size={16} />
          </Link>
        )}
      </div>
    </article>
  );
}

function PsychologistProfilePage() {
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const [profile, setProfile] = useState<DirectoryProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestIntroduction, setRequestIntroduction] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [requestSending, setRequestSending] = useState(false);
  const [requestStatus, setRequestStatus] = useState<
    "pending" | "accepted" | "declined" | "cancelled" | ""
  >("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase}/api/psychologists/${encodeURIComponent(id)}`, {
      credentials: "omit",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            response.status === 404
              ? "This verified profile is not available."
              : (data.message ?? "Unable to load this profile."),
          );
        setProfile(data.psychologist);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load this profile.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/message-requests`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const result = (await response.json().catch(() => ({}))) as {
          requests?: PatientPsychologistRequest[];
        };
        const existing = result.requests?.find(
          (item) => item.psychologistProfileId === id,
        );
        if (existing) setRequestStatus(existing.status);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [id]);

  async function sendMessageRequest() {
    setRequestSending(true);
    setRequestMessage("");
    try {
      const response = await fetch(
        `${apiBase}/api/message-requests/${encodeURIComponent(id)}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ introduction: requestIntroduction }),
        },
      );
      const result = (await response.json().catch(() => ({}))) as {
        message?: string;
        request?: {
          status?: "pending" | "accepted" | "declined" | "cancelled";
        };
      };
      if (response.status === 401) {
        navigate("/login", { state: { returnTo: `/psychologists/${id}` } });
        return;
      }
      if (!response.ok)
        throw new Error(result.message ?? "Unable to send your request.");
      setRequestIntroduction("");
      setRequestStatus(result.request?.status ?? "pending");
      setRequestMessage(result.message ?? "Your request has been sent.");
    } catch (reason) {
      setRequestMessage(
        reason instanceof Error
          ? reason.message
          : "Unable to send your request.",
      );
    } finally {
      setRequestSending(false);
    }
  }
  return (
    <div className="site-shell page-shell">
      <PublicHeader />
      <main className="page-main directory-detail-page">
        <Link className="text-link" to="/psychologists">
          ← Back to psychologists
        </Link>
        {loading && <p role="status">Loading verified profile…</p>}
        {error && (
          <div className="notice notice-coral" role="alert">
            {error}
          </div>
        )}
        {profile && (
          <>
            <section className="directory-profile-hero">
              <DirectoryCard profile={profile} showLink={false} />
              <div className="content-card">
                <p className="eyebrow">Professional profile</p>
                <h2>Care shaped around your needs.</h2>
                <p>
                  {profile.bio ||
                    "This professional has not added a biography yet."}
                </p>
                <p>
                  <strong>Faith compatibility:</strong>{" "}
                  {profile.faithCompatibility ||
                    "Discussed according to your preferences."}{" "}
                  Faith is optional and does not replace professional
                  mental-health care.
                </p>
                <h3>Qualifications</h3>
                {profile.qualifications?.length ? (
                  <ul className="profile-qualification-list">
                    {profile.qualifications.map((item, index) => (
                      <li key={`${item.degree ?? item.qualification}-${index}`}>
                        <strong>{item.degree || item.qualification}</strong>
                        {item.institution && <span>{item.institution}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    Qualification details are not available on this profile.
                  </p>
                )}
                <div className="message-request-composer">
                  <h3>Add psychologist</h3>
                  <p>
                    Send a contact request with an optional introduction. If the
                    psychologist accepts, a private conversation will open. Keep
                    sensitive health details for that conversation.
                  </p>
                  <label>
                    Optional introduction
                    <textarea
                      maxLength={500}
                      value={requestIntroduction}
                      onChange={(event) =>
                        setRequestIntroduction(event.target.value)
                      }
                      placeholder="Hello, I would like to learn more about your approach…"
                    />
                  </label>
                  {requestStatus === "accepted" ? (
                    <Link className="button" to="/patient/messages">
                      Message psychologist <ArrowRight size={16} />
                    </Link>
                  ) : requestStatus === "pending" ? (
                    <button className="button button-secondary" disabled>
                      Request sent · waiting for response
                    </button>
                  ) : (
                    <button
                      className="button"
                      type="button"
                      disabled={requestSending}
                      onClick={() => void sendMessageRequest()}
                    >
                      {requestSending ? "Sending request…" : "Add psychologist"}
                      <ArrowRight size={16} />
                    </button>
                  )}
                  {requestMessage && (
                    <p className="form-status" role="status">
                      {requestMessage}
                    </p>
                  )}
                </div>
                <ProfileReportForm profileId={profile.id} />
              </div>
            </section>
            <AppointmentBookingSection profile={profile} />
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

type AvailableTime = {
  id: string;
  startTime: string;
  endTime: string;
  timezone: string;
  sessionTypes: string[];
  status?: string;
};

function localDateTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}

function zonedDateTimeToUtc(value: string, timezone: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a valid local date and time.");
  const parts = match.slice(1).map(Number);
  const [year, month, day, hour, minute] = parts;
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const rendered = Object.fromEntries(
      formatter
        .formatToParts(new Date(guess))
        .map((part) => [part.type, Number(part.value)]),
    );
    const represented = Date.UTC(
      rendered.year,
      rendered.month - 1,
      rendered.day,
      rendered.hour,
      rendered.minute,
    );
    const delta = target - represented;
    if (delta === 0) return new Date(guess);
    guess += delta;
  }
  throw new Error(
    "That local time does not exist in the selected timezone. Choose another time.",
  );
}

function AppointmentBookingSection({ profile }: { profile: DirectoryProfile }) {
  const [availability, setAvailability] = useState<AvailableTime[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [sessionType, setSessionType] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const selected = availability.find((slot) => slot.id === selectedId);

  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `${apiBase}/api/psychologists/${encodeURIComponent(profile.id)}/availability`,
      {
        credentials: "omit",
        signal: controller.signal,
      },
    )
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(data.message ?? "Unable to load available times.");
        setAvailability(data.availability ?? []);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load available times.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [profile.id]);

  async function bookAppointment() {
    if (!selected || !sessionType) return;
    setMessage("Requesting your appointment…");
    try {
      const response = await fetch(`${apiBase}/api/patient/appointments`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          psychologistProfileId: profile.id,
          availabilityId: selected.id,
          sessionType,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Please sign in as a patient to request an appointment."
            : (result.message ?? "We could not request this appointment."),
        );
      setMessage(
        "Appointment requested. You can review it in your patient appointments.",
      );
      setAvailability((current) =>
        current.filter((slot) => slot.id !== selected.id),
      );
      setSelectedId("");
      setSessionType("");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not request this appointment.",
      );
    }
  }

  return (
    <section
      className="form-card appointment-booking"
      aria-labelledby="booking-title"
    >
      <p className="eyebrow">Appointment availability</p>
      <h2 id="booking-title">Choose a time to request</h2>
      <p>
        Times are shown in the psychologist’s selected timezone. Your request is
        not confirmed until the psychologist responds.
      </p>
      {loading && <p role="status">Loading available times…</p>}
      {!loading && availability.length === 0 && (
        <p>
          No appointment times are available right now. Please check again
          later.
        </p>
      )}
      {availability.length > 0 && (
        <>
          <div
            className="appointment-slot-list"
            role="group"
            aria-label="Available appointment times"
          >
            {availability.map((slot) => (
              <button
                className="appointment-slot"
                type="button"
                key={slot.id}
                aria-pressed={selectedId === slot.id}
                onClick={() => {
                  setSelectedId(slot.id);
                  setSessionType(slot.sessionTypes[0] ?? "");
                }}
              >
                <span>{localDateTime(slot.startTime, slot.timezone)}</span>
                <small>{slot.timezone}</small>
              </button>
            ))}
          </div>
          {selected && (
            <div className="appointment-action-row">
              <label>
                Session type
                <select
                  value={sessionType}
                  onChange={(event) => setSessionType(event.target.value)}
                >
                  {selected.sessionTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="button"
                type="button"
                onClick={() => void bookAppointment()}
              >
                Request appointment <ArrowRight size={16} />
              </button>
            </div>
          )}
        </>
      )}
      {message && (
        <p className="form-status" role="status">
          {message}
        </p>
      )}
    </section>
  );
}

const intakeFields = [
  ["mainReason", "What brings you here?"],
  ["currentConcerns", "Current concerns"],
  ["emotionalChallenges", "Emotional challenges"],
  ["relationshipChallenges", "Relationship challenges"],
  ["workSchoolChallenges", "Work or school challenges"],
  ["griefLoss", "Grief or loss"],
  ["faithRelatedConcerns", "Faith-related concerns"],
  ["previousProfessionalSupport", "Previous professional support"],
  ["preferredSupportApproach", "Preferred support approach"],
  ["additionalInformation", "Anything else you would like to share"],
] as const;

const intakePromptOptions: Record<(typeof intakeFields)[number][0], string[]> =
  {
    mainReason: [
      "I would like support with…",
      "Something has changed recently, and I want help making sense of it…",
      "I am not sure where to begin, but I would like someone to listen…",
    ],
    currentConcerns: [
      "A concern taking up a lot of my attention is…",
      "A situation I would like help thinking through is…",
      "Something I would like to feel more prepared for is…",
    ],
    emotionalChallenges: [
      "Lately, I have been feeling…",
      "It has been difficult to manage…",
      "I have noticed a change in my mood or energy around…",
    ],
    relationshipChallenges: [
      "I would like help with communication around…",
      "A relationship or boundary I am thinking about is…",
      "I want support navigating a change in…",
    ],
    workSchoolChallenges: [
      "Work or school has felt challenging because…",
      "I would like help balancing…",
      "A recent change in my work or studies is…",
    ],
    griefLoss: [
      "I am adjusting to a loss or change involving…",
      "I would like space to talk about someone or something I miss…",
      "Grief has affected my day-to-day life by…",
    ],
    faithRelatedConcerns: [
      "A question about faith or spirituality I am carrying is…",
      "I would like faith to be part of support in this way…",
      "I prefer to keep faith separate from professional support for now…",
    ],
    previousProfessionalSupport: [
      "I have not worked with a professional before…",
      "I am currently receiving professional support…",
      "I have received professional support in the past…",
      "I would prefer to discuss this privately later…",
    ],
    preferredSupportApproach: [
      "It helps me when someone listens before offering ideas…",
      "I would appreciate practical tools I can try between conversations…",
      "I prefer to work together on clear goals…",
      "I would like faith or Scripture discussed only when I invite it…",
    ],
    additionalInformation: [
      "Something that helps me feel comfortable in a conversation is…",
      "A question I would like to ask a professional is…",
      "There is nothing else I would like to share right now…",
    ],
  };

function addIntakePrompt(select: HTMLSelectElement) {
  const prompt = select.value;
  const textarea = select.parentElement?.querySelector("textarea");
  if (prompt && textarea) {
    textarea.value = textarea.value.trim()
      ? `${textarea.value.trim()}\n${prompt}`
      : prompt;
  }
  select.value = "";
}

function PatientNav() {
  return (
    <nav className="patient-nav" aria-label="Patient navigation">
      <NavLink to="/patient/dashboard">Dashboard</NavLink>
      <NavLink to="/psychologists">Find a psychologist</NavLink>
      <NavLink to="/patient/connections">My psychologists</NavLink>
      <NavLink to="/patient/appointments">Appointments</NavLink>
      <NavLink to="/patient/payments">Payments</NavLink>
      <NavLink to="/patient/messages">Messages</NavLink>
      <NavLink to="/patient/profile">Profile</NavLink>
      <NavLink to="/patient/onboarding">Onboarding</NavLink>
      <NavLink to="/patient/intake">Intake</NavLink>
      <NavLink to="/patient/settings">Settings</NavLink>
    </nav>
  );
}

type PatientPsychologistRequest = {
  id: string;
  psychologistProfileId?: string;
  psychologistName?: string;
  professionalTitle?: string;
  profileImage?: string;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt?: string;
  conversationId?: string;
};

function PatientConnectionsPage() {
  const [requests, setRequests] = useState<PatientPsychologistRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${apiBase}/api/message-requests`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json().catch(() => ({}))) as {
          requests?: PatientPsychologistRequest[];
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            result.message ?? "Unable to load your psychologists.",
          );
        setRequests(result.requests ?? []);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load your psychologists.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <PatientShell>
      <section className="page-hero">
        <p className="eyebrow">Your care connections</p>
        <h1>My psychologists.</h1>
        <p>
          Request a connection with a verified psychologist. Private messaging
          becomes available after they accept.
        </p>
        <Link className="button" to="/psychologists">
          Find a psychologist <ArrowRight size={16} />
        </Link>
      </section>
      {error && (
        <div className="notice notice-coral" role="alert">
          {error}
        </div>
      )}
      {loading && <p role="status">Loading your requests…</p>}
      {!loading && !error && requests.length === 0 && (
        <section className="content-card directory-empty">
          <h2>Your connections will appear here</h2>
          <p>
            Browse verified profiles and choose “Add psychologist” to send a
            private contact request. You can message after the psychologist
            accepts.
          </p>
          <Link className="button" to="/psychologists">
            Browse psychologists <ArrowRight size={16} />
          </Link>
        </section>
      )}
      <section
        className="patient-connections-list"
        aria-label="Psychologist requests"
      >
        {requests.map((item) => (
          <article
            className="content-card patient-connection-card"
            key={item.id}
          >
            {item.profileImage ? (
              <img
                className="directory-avatar"
                src={item.profileImage}
                alt=""
                width={58}
                height={58}
                loading="lazy"
              />
            ) : (
              <span
                className="directory-avatar directory-avatar-placeholder"
                aria-hidden="true"
              >
                {(item.psychologistName ?? "P")
                  .split(/\s+/)
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </span>
            )}
            <div className="patient-connection-copy">
              <p className="eyebrow">{item.status.replaceAll("_", " ")}</p>
              <h2>{item.psychologistName ?? "Verified psychologist"}</h2>
              <p>{item.professionalTitle ?? "Professional profile"}</p>
              <p>
                {item.status === "pending"
                  ? "Your request is waiting for a response. Messaging will open if they accept."
                  : item.status === "accepted"
                    ? "Your request was accepted. You can now start a private conversation."
                    : item.status === "declined"
                      ? "This request was declined. You can choose another verified psychologist."
                      : "This request is no longer active."}
              </p>
            </div>
            {item.status === "accepted" ? (
              <Link className="button" to="/patient/messages">
                Message psychologist <ArrowRight size={16} />
              </Link>
            ) : item.psychologistProfileId ? (
              <Link
                className="button button-secondary"
                to={`/psychologists/${encodeURIComponent(item.psychologistProfileId)}`}
              >
                View profile
              </Link>
            ) : null}
          </article>
        ))}
      </section>
    </PatientShell>
  );
}

function PatientShell({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell page-shell patient-shell">
      <PublicHeader />
      <main className="page-main">
        <PatientNav />
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}

function PatientPage({ page }: { page: string }) {
  if (page === "dashboard")
    return (
      <PatientShell>
        <section className="page-hero">
          <p className="eyebrow">Patient dashboard</p>
          <h1>Your care space.</h1>
          <p>
            A private place to prepare for support and choose your next step.
          </p>
        </section>
        <section className="dashboard-grid">
          <article className="content-card">
            <p className="eyebrow">Your next step</p>
            <h2>Explore verified psychologists</h2>
            <p>
              Compare professional qualifications, specialties, languages,
              session preferences and faith compatibility. Your intake is not
              shared with the directory.
            </p>
            <Link className="button" to="/psychologists">
              Find a psychologist <ArrowRight size={17} />
            </Link>
          </article>
          <article className="content-card">
            <p className="eyebrow">Next step</p>
            <h2>Prepare for a first conversation</h2>
            <p>
              Your intake is saved privately. Review your preferences or explore
              verified professionals when you are ready.
            </p>
            <Link className="button" to="/patient/intake">
              Review my profile <ArrowRight size={17} />
            </Link>
          </article>
          <article className="content-card">
            <p className="eyebrow">Your choices</p>
            <h2>Set your preferences</h2>
            <p>
              Choose language, communication, session and faith preferences at
              your own pace.
            </p>
            <Link className="text-link" to="/patient/profile">
              Review profile <ArrowRight size={16} />
            </Link>
          </article>
        </section>
      </PatientShell>
    );

  if (page === "intake") return <PatientIntakePage />;

  const pageDetails: Record<
    string,
    { eyebrow: string; title: string; description: string }
  > = {
    profile: {
      eyebrow: "Your profile",
      title: "A profile shaped by you.",
      description:
        "Keep the details that help a future professional understand how to support you.",
    },
    onboarding: {
      eyebrow: "Welcome",
      title: "Start at your own pace.",
      description:
        "A few thoughtful choices can help make your first step feel clearer.",
    },
    settings: {
      eyebrow: "Privacy and preferences",
      title: "You stay in control.",
      description:
        "Manage communication, privacy and faith preferences as your needs change.",
    },
  };
  const details = pageDetails[page];
  return (
    <PatientShell>
      <section className="page-hero">
        <p className="eyebrow">{details.eyebrow}</p>
        <h1>{details.title}</h1>
        <p>{details.description}</p>
      </section>
      <PatientProfileForm page={page} />
    </PatientShell>
  );
}

function PatientAccessGate({
  children,
  stage = "complete",
}: {
  children: ReactNode;
  stage?: "onboarding" | "intake" | "complete";
}) {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    void fetch(`${apiBase}/api/auth/me`, { credentials: "include" })
      .then(async (authResponse) => {
        const auth = (await authResponse.json().catch(() => ({}))) as {
          user?: { role?: string };
        };
        if (!authResponse.ok || auth.user?.role !== "patient") {
          navigate("/login", { replace: true });
          return null;
        }
        const progressResponse = await fetch(
          `${apiBase}/api/patient/progress`,
          { credentials: "include" },
        );
        if (!progressResponse.ok)
          throw new Error("We could not check your setup progress.");
        return progressResponse.json() as Promise<{
          onboardingComplete: boolean;
          intakeComplete: boolean;
        }>;
      })
      .then((progress) => {
        if (!active || !progress) return;
        if (!progress.onboardingComplete && stage !== "onboarding")
          navigate("/patient/onboarding", { replace: true });
        else if (progress.onboardingComplete && stage === "onboarding")
          navigate(
            progress.intakeComplete ? "/patient/dashboard" : "/patient/intake",
            { replace: true },
          );
        else if (!progress.onboardingComplete && stage === "intake")
          navigate("/patient/onboarding", { replace: true });
        else if (
          progress.onboardingComplete &&
          !progress.intakeComplete &&
          stage !== "intake"
        )
          navigate("/patient/intake", { replace: true });
        else if (progress.intakeComplete && stage === "intake")
          navigate("/patient/dashboard", { replace: true });
        else setReady(true);
      })
      .catch(() => {
        if (active) navigate("/login", { replace: true });
      });
    return () => {
      active = false;
    };
  }, [navigate, stage]);
  return ready ? (
    <>{children}</>
  ) : (
    <main className="page-main">
      <p role="status">Checking your patient setup…</p>
    </main>
  );
}

type PatientProfileFormValues = {
  preferredName: string;
  country: string;
  language: string;
  timezone: string;
  communicationPreferences: string;
  sessionPreferences: string;
  faithPreference: string;
  onboardingComplete: boolean;
  profileImageUrl?: string;
};

const emptyPatientProfileForm: PatientProfileFormValues = {
  preferredName: "",
  country: "",
  language: "",
  timezone: "",
  communicationPreferences: "",
  sessionPreferences: "",
  faithPreference: "",
  onboardingComplete: false,
};

function PatientProfileForm({ page }: { page: string }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(emptyPatientProfileForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);

  const uploadPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoBusy(true);
    setError("");
    setStatus("");
    try {
      const form = new FormData();
      form.append("photo", file);
      const response = await fetch(`${apiBase}/api/patient/profile/photo`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const result = (await response.json().catch(() => ({}))) as {
        profileImageUrl?: string;
        message?: string;
      };
      if (!response.ok || !result.profileImageUrl)
        throw new Error(
          result.message ?? "Profile photo could not be uploaded.",
        );
      setProfile((current) => ({
        ...current,
        profileImageUrl: `${result.profileImageUrl}?v=${Date.now()}`,
      }));
      setStatus("Profile photo updated.");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Profile photo could not be uploaded.",
      );
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    const response = await fetch(`${apiBase}/api/patient/profile/photo`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!response.ok) {
      setError("Profile photo could not be removed.");
      return;
    }
    setProfile((current) => ({ ...current, profileImageUrl: undefined }));
    setStatus("Profile photo removed.");
  };

  useEffect(() => {
    const controller = new AbortController();
    const profileEndpoint =
      page === "settings" ? "/api/patient/settings" : "/api/patient/profile";
    void fetch(`${apiBase}${profileEndpoint}`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = (await response.json().catch(() => ({}))) as {
          profile?: Partial<PatientProfileFormValues>;
          message?: string;
        };
        if (!response.ok)
          throw new Error(
            response.status === 401
              ? "Please sign in to manage your patient profile."
              : (result.message ?? "We could not load your profile."),
          );
        setProfile({ ...emptyPatientProfileForm, ...result.profile });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "We could not load your profile.",
          );
      })
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [page]);

  const change = (field: keyof PatientProfileFormValues, value: string) =>
    setProfile((current) => ({ ...current, [field]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    const onboarding = page === "onboarding";
    const endpoint =
      page === "settings"
        ? "/api/patient/settings"
        : onboarding
          ? "/api/patient/onboarding/complete"
          : "/api/patient/profile";
    const profileFields = {
      preferredName: profile.preferredName,
      country: profile.country,
      language: profile.language,
      timezone: profile.timezone,
      communicationPreferences: profile.communicationPreferences,
      sessionPreferences: profile.sessionPreferences,
      faithPreference: profile.faithPreference,
    };
    try {
      const response = await fetch(`${apiBase}${endpoint}`, {
        method: onboarding ? "POST" : "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profileFields,
          ...(onboarding ? { completeOnboarding: true } : {}),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        profile?: Partial<PatientProfileFormValues>;
        message?: string;
      };
      if (!response.ok)
        throw new Error(
          response.status === 401
            ? "Please sign in to save your patient profile."
            : (result.message ?? "We could not save your profile."),
        );
      setProfile({ ...emptyPatientProfileForm, ...result.profile });
      setStatus(
        onboarding
          ? "Your profile is saved and onboarding is complete."
          : "Your profile and preferences have been saved.",
      );
      if (onboarding) navigate("/patient/intake");
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "We could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="form-card">
      {loading && <p role="status">Loading your profile…</p>}
      {error && (
        <p className="form-status" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={submit}>
        <section className="patient-photo-field" aria-label="Profile photo">
          {profile.profileImageUrl ? (
            <img
              src={`${apiBase}${profile.profileImageUrl}`}
              alt="Your profile"
            />
          ) : (
            <span aria-hidden="true">
              <Users size={27} />
            </span>
          )}
          <div>
            <strong>Profile picture</strong>
            <p>JPEG, PNG or WebP, up to 5 MB. Only you can view it.</p>
            <label className="button button-secondary patient-photo-upload">
              {photoBusy
                ? "Uploading…"
                : profile.profileImageUrl
                  ? "Change photo"
                  : "Upload photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={photoBusy}
                onChange={(event) => {
                  void uploadPhoto(event.target.files?.[0]);
                  event.currentTarget.value = "";
                }}
              />
            </label>
            {profile.profileImageUrl && (
              <button
                className="text-link"
                type="button"
                onClick={() => void removePhoto()}
              >
                Remove photo
              </button>
            )}
          </div>
        </section>
        <div className="form-grid">
          <label>
            Preferred name
            <input
              name="preferredName"
              value={profile.preferredName}
              onChange={(event) => change("preferredName", event.target.value)}
              maxLength={80}
            />
          </label>
          <label>
            Country
            <input
              name="country"
              value={profile.country}
              onChange={(event) => change("country", event.target.value)}
              placeholder="Country or region"
              maxLength={100}
            />
          </label>
          <label>
            Language
            <input
              name="language"
              value={profile.language}
              onChange={(event) => change("language", event.target.value)}
              placeholder="English"
              maxLength={80}
            />
          </label>
          <label>
            Timezone
            <input
              name="timezone"
              value={profile.timezone}
              onChange={(event) => change("timezone", event.target.value)}
              placeholder="Africa/Lagos"
              maxLength={80}
            />
          </label>
          <label>
            Communication preferences
            <input
              name="communicationPreferences"
              value={profile.communicationPreferences}
              onChange={(event) =>
                change("communicationPreferences", event.target.value)
              }
              placeholder="Secure messages"
              maxLength={500}
            />
          </label>
          <label>
            Session preferences
            <input
              name="sessionPreferences"
              value={profile.sessionPreferences}
              onChange={(event) =>
                change("sessionPreferences", event.target.value)
              }
              placeholder="Online sessions"
              maxLength={500}
            />
          </label>
          <label>
            Christian faith preferences
            <input
              name="faithPreference"
              value={profile.faithPreference}
              onChange={(event) =>
                change("faithPreference", event.target.value)
              }
              placeholder="Optional to discuss"
              maxLength={500}
            />
          </label>
        </div>
        <button className="button" type="submit" disabled={saving || loading}>
          {saving
            ? "Saving…"
            : page === "onboarding"
              ? "Save and complete onboarding"
              : "Save profile and preferences"}{" "}
          <Check size={17} />
        </button>
        {status && (
          <p className="form-status" role="status">
            {status}
          </p>
        )}
      </form>
    </section>
  );
}

function PatientIntakePage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  return (
    <PatientShell>
      <section className="page-hero">
        <p className="eyebrow">Mental-health intake</p>
        <h1>Share what support could look like.</h1>
        <p>
          This is not a diagnostic questionnaire. You choose what you want to
          share, and a professional can use it as context for your first
          conversation.
        </p>
        <div className="notice notice-coral">
          <HeartHandshake size={20} />
          <span>
            <strong>Immediate danger?</strong> Contact your local emergency
            service, crisis service or a trusted person immediately.
            PERSPECTIVES is not an emergency service.
          </span>
        </div>
      </section>
      <section className="form-card">
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (saving) return;
            setSaving(true);
            setStatus("Saving securely…");
            const values = Object.fromEntries(
              new FormData(event.currentTarget),
            );
            try {
              const response = await fetch(`${apiBase}/api/patient/intake`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...values,
                  consentVersion: "2026-01",
                }),
              });
              if (!response.ok) throw new Error("Unable to save intake");
              setStatus(
                "Your intake was saved securely to your patient account.",
              );
              navigate("/patient/dashboard", { replace: true });
            } catch {
              setStatus(
                "We could not save your intake. Please sign in and try again.",
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          <div className="form-grid intake-form">
            {intakeFields.map(([name, label]) => (
              <div className="intake-field" key={name}>
                <label htmlFor={`intake-${name}`}>{label}</label>
                <select
                  id={`prompt-${name}`}
                  aria-label={`Optional prompts for ${label}`}
                  defaultValue=""
                  onChange={(event) => addIntakePrompt(event.currentTarget)}
                >
                  <option value="">Choose an optional prompt</option>
                  {intakePromptOptions[name].map((prompt) => (
                    <option key={prompt} value={prompt}>
                      {prompt}
                    </option>
                  ))}
                </select>
                <textarea
                  id={`intake-${name}`}
                  name={name}
                  rows={3}
                  maxLength={5000}
                  placeholder="Write freely. This field is optional."
                />
              </div>
            ))}
          </div>
          <label className="check-row">
            <input type="checkbox" required /> I understand this information is
            voluntary and is not used to generate a diagnosis.
          </label>
          <button className="button" type="submit" disabled={saving}>
            {saving ? "Saving intake…" : "Save intake securely"}{" "}
            <ShieldCheck size={17} />
          </button>
          {status && (
            <p className="form-status" role="status">
              {status}
            </p>
          )}
        </form>
      </section>
    </PatientShell>
  );
}

type AppointmentItem = {
  id: string;
  psychologistProfileId: string;
  availabilityId: string;
  startTime: string;
  endTime: string;
  timezone: string;
  sessionType: string;
  status: string;
};

function AppointmentMessageButton({
  appointmentId,
  role,
}: {
  appointmentId: string;
  role: "patient" | "psychologist";
}) {
  const navigate = useNavigate();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="appointment-message-action">
      <button
        className="button-secondary"
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setStatus("");
          try {
            const response = await fetch(`${apiBase}/api/conversations`, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ appointmentId }),
            });
            if (!response.ok)
              throw new Error(
                "Please sign in and confirm you can access this appointment.",
              );
            navigate(
              role === "patient"
                ? "/patient/messages"
                : "/psychologist/messages",
            );
          } catch (error) {
            setStatus(
              error instanceof Error
                ? error.message
                : "Unable to open messaging.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening…" : "Message care partner"}
      </button>
      {status && <span role="alert">{status}</span>}
    </div>
  );
}

function PatientAppointmentsPage() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [availability, setAvailability] = useState<AvailableTime[]>([]);
  const [reschedulingId, setReschedulingId] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase}/api/patient/appointments`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            response.status === 401
              ? "Sign in as a patient to view your appointments."
              : (data.message ?? "Unable to load appointments."),
          );
        setAppointments(data.appointments ?? []);
        setMessage("");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load appointments.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  async function cancel(id: string) {
    const response = await fetch(
      `${apiBase}/api/patient/appointments/${encodeURIComponent(id)}/cancel`,
      { method: "PATCH", credentials: "include" },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.message ?? "Unable to cancel this appointment.");
      return;
    }
    setMessage("Appointment cancelled.");
    setReload((value) => value + 1);
  }
  async function chooseReschedule(appointment: AppointmentItem) {
    if (reschedulingId === appointment.id) {
      setReschedulingId("");
      setAvailability([]);
      return;
    }
    setReschedulingId(appointment.id);
    setMessage("");
    const response = await fetch(
      `${apiBase}/api/psychologists/${encodeURIComponent(appointment.psychologistProfileId)}/availability`,
      { credentials: "omit" },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.message ?? "Unable to load available times.");
      return;
    }
    setAvailability(data.availability ?? []);
  }
  async function reschedule(appointmentId: string, availabilityId: string) {
    const response = await fetch(
      `${apiBase}/api/patient/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityId }),
      },
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(data.message ?? "Unable to reschedule this appointment.");
      return;
    }
    setMessage(
      "Appointment rescheduled. Your psychologist will see the updated request.",
    );
    setReschedulingId("");
    setAvailability([]);
    setReload((value) => value + 1);
  }
  return (
    <PatientShell>
      <section className="page-hero">
        <p className="eyebrow">Your care schedule</p>
        <h1>Appointments, at your pace.</h1>
        <p>
          Requests remain pending until your psychologist confirms them. You can
          manage or review your appointments here.
        </p>
      </section>
      {loading && <p role="status">Loading your appointments…</p>}
      {message && (
        <div className="notice" role="status">
          {message}
        </div>
      )}
      {!loading && appointments.length === 0 && (
        <section className="content-card">
          <h2>No appointments yet</h2>
          <p>
            When you find a verified psychologist, their available times will be
            shown on their profile.
          </p>
          <Link className="button" to="/psychologists">
            Find a psychologist <ArrowRight size={16} />
          </Link>
        </section>
      )}
      <section className="appointment-list" aria-label="Appointment history">
        {appointments.map((appointment) => (
          <article
            className="content-card appointment-card"
            key={appointment.id}
          >
            <div>
              <p className="eyebrow">
                {appointment.status.replaceAll("_", " ")}
              </p>
              <h2>
                {localDateTime(appointment.startTime, appointment.timezone)}
              </h2>
              <p>
                {appointment.sessionType} · {appointment.timezone}
              </p>
            </div>
            {["requested", "confirmed", "rescheduled"].includes(
              appointment.status,
            ) && (
              <div className="appointment-actions">
                <Link
                  className="button button-secondary"
                  to={`/patient/checkout/${encodeURIComponent(appointment.id)}`}
                >
                  Checkout
                </Link>
                <AppointmentMessageButton
                  appointmentId={appointment.id}
                  role="patient"
                />
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void chooseReschedule(appointment)}
                >
                  Choose a new time
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void cancel(appointment.id)}
                >
                  Cancel
                </button>
              </div>
            )}
            {reschedulingId === appointment.id && (
              <div
                className="appointment-slot-list"
                role="group"
                aria-label="Choose a new appointment time"
              >
                {availability.length === 0 ? (
                  <p>No alternative times are available.</p>
                ) : (
                  availability
                    .filter((slot) => slot.id !== appointment.availabilityId)
                    .map((slot) => (
                      <button
                        className="appointment-slot"
                        type="button"
                        key={slot.id}
                        onClick={() => void reschedule(appointment.id, slot.id)}
                      >
                        <span>
                          {localDateTime(slot.startTime, slot.timezone)}
                        </span>
                        <small>{slot.timezone}</small>
                      </button>
                    ))
                )}
              </div>
            )}
          </article>
        ))}
      </section>
    </PatientShell>
  );
}

function PsychologistSchedulingPage({
  availabilityOnly = false,
}: {
  availabilityOnly?: boolean;
}) {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [availability, setAvailability] = useState<AvailableTime[]>([]);
  const [message, setMessage] = useState("");
  const [reschedulingId, setReschedulingId] = useState("");
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`${apiBase}/api/psychologist/appointments`, {
        credentials: "include",
        signal: controller.signal,
      }),
      fetch(`${apiBase}/api/psychologist/availability`, {
        credentials: "include",
        signal: controller.signal,
      }),
    ])
      .then(async ([appointmentsResponse, availabilityResponse]) => {
        const appointmentsData = await appointmentsResponse
          .json()
          .catch(() => ({}));
        const availabilityData = await availabilityResponse
          .json()
          .catch(() => ({}));
        if (!appointmentsResponse.ok || !availabilityResponse.ok)
          throw new Error(
            appointmentsData.message ??
              availabilityData.message ??
              (appointmentsResponse.status === 401 ||
              availabilityResponse.status === 401
                ? "Sign in as a psychologist to manage your schedule."
                : "This account cannot manage a psychologist schedule. Check that you are signed in with your psychologist account."),
          );
        setAppointments(appointmentsData.appointments ?? []);
        setAvailability(availabilityData.availability ?? []);
        setMessage("");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to load your schedule.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  async function createAvailability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const sessionTypes = String(form.get("sessionTypes"))
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    try {
      const startTime = zonedDateTimeToUtc(
        String(form.get("startTime")),
        timezone,
      );
      const endTime = zonedDateTimeToUtc(String(form.get("endTime")), timezone);
      const response = await fetch(`${apiBase}/api/psychologist/availability`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: startTime.toISOString(),
          endTime: endTime.toISOString(),
          timezone,
          sessionTypes,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage(data.message ?? "Unable to save availability.");
        return;
      }
      formElement.reset();
      setMessage("Availability saved.");
      setReload((value) => value + 1);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to save availability.",
      );
    }
  }
  async function updateAvailability(
    id: string,
    status: "available" | "blocked",
  ) {
    const response = await fetch(
      `${apiBase}/api/psychologist/availability/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    const data = await response.json().catch(() => ({}));
    setMessage(
      response.ok
        ? `Time ${status === "blocked" ? "blocked" : "opened"}.`
        : (data.message ?? "Unable to update this time."),
    );
    if (response.ok) setReload((value) => value + 1);
  }
  async function updateAppointment(id: string, status: string) {
    const response = await fetch(
      `${apiBase}/api/psychologist/appointments/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      },
    );
    const data = await response.json().catch(() => ({}));
    setMessage(
      response.ok
        ? `Appointment marked ${status.replaceAll("_", " ")}.`
        : (data.message ?? "Unable to update this appointment."),
    );
    if (response.ok) setReload((value) => value + 1);
  }
  async function rescheduleAppointment(
    appointmentId: string,
    availabilityId: string,
  ) {
    const response = await fetch(
      `${apiBase}/api/psychologist/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
      {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ availabilityId }),
      },
    );
    const data = await response.json().catch(() => ({}));
    setMessage(
      response.ok
        ? "Appointment time updated."
        : (data.message ?? "Unable to reschedule this appointment."),
    );
    if (response.ok) {
      setReschedulingId("");
      setReload((value) => value + 1);
    }
  }
  return (
    <div className="site-shell page-shell patient-shell">
      <PublicHeader />
      <main className="page-main">
        <PsychologistNav />
        <section className="page-hero">
          <p className="eyebrow">Professional schedule</p>
          <h1>
            {availabilityOnly
              ? "Manage your availability."
              : "Your appointments."}
          </h1>
          <p>
            Schedule times in your local timezone. Patient requests are held
            against the slot to prevent double booking.
          </p>
        </section>
        {message && (
          <div className="notice" role="status">
            {message}
          </div>
        )}
        {availabilityOnly && (
          <section className="form-card">
            <h2>Add availability</h2>
            <form
              className="form-grid"
              onSubmit={(event) => void createAvailability(event)}
            >
              <label>
                Start date and time
                <input required name="startTime" type="datetime-local" />
              </label>
              <label>
                End date and time
                <input required name="endTime" type="datetime-local" />
              </label>
              <label>
                Timezone
                <input
                  required
                  value={timezone}
                  onChange={(event) => setTimezone(event.target.value)}
                />
              </label>
              <label>
                Session types (comma-separated)
                <input
                  required
                  name="sessionTypes"
                  placeholder="video, in-person"
                />
              </label>
              <button className="button" type="submit">
                Save availability <Check size={16} />
              </button>
            </form>
          </section>
        )}
        {loading && <p role="status">Loading schedule…</p>}
        {availabilityOnly && (
          <section className="appointment-list" aria-label="Your availability">
            <h2>Scheduled times</h2>
            {availability.map((slot) => (
              <article className="content-card appointment-card" key={slot.id}>
                <div>
                  <p className="eyebrow">{slot.status}</p>
                  <h3>{localDateTime(slot.startTime, slot.timezone)}</h3>
                  <p>
                    {slot.sessionTypes.join(" · ")} · {slot.timezone}
                  </p>
                </div>
                {slot.status !== "booked" && (
                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      void updateAvailability(
                        slot.id,
                        slot.status === "blocked" ? "available" : "blocked",
                      )
                    }
                  >
                    {slot.status === "blocked"
                      ? "Open this time"
                      : "Block this time"}
                  </button>
                )}
              </article>
            ))}
          </section>
        )}
        {!availabilityOnly && (
          <section
            className="appointment-list"
            aria-label="Patient appointment requests"
          >
            {appointments.length === 0 && !loading && (
              <p>No appointment requests yet.</p>
            )}
            {appointments.map((appointment) => (
              <article
                className="content-card appointment-card"
                key={appointment.id}
              >
                <div>
                  <p className="eyebrow">
                    {appointment.status.replaceAll("_", " ")}
                  </p>
                  <h2>
                    {localDateTime(appointment.startTime, appointment.timezone)}
                  </h2>
                  <p>
                    {appointment.sessionType} · {appointment.timezone}
                  </p>
                </div>
                {["requested", "rescheduled"].includes(appointment.status) && (
                  <div className="appointment-actions">
                    <button
                      className="button"
                      type="button"
                      onClick={() =>
                        void updateAppointment(appointment.id, "confirmed")
                      }
                    >
                      Confirm
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        void updateAppointment(appointment.id, "cancelled")
                      }
                    >
                      Cancel
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        setReschedulingId(
                          reschedulingId === appointment.id
                            ? ""
                            : appointment.id,
                        )
                      }
                    >
                      Choose new time
                    </button>
                  </div>
                )}
                {appointment.status === "confirmed" && (
                  <div className="appointment-actions">
                    <AppointmentMessageButton
                      appointmentId={appointment.id}
                      role="psychologist"
                    />
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        void updateAppointment(appointment.id, "completed")
                      }
                    >
                      Mark completed
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        void updateAppointment(appointment.id, "no_show")
                      }
                    >
                      Mark no-show
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        void updateAppointment(appointment.id, "cancelled")
                      }
                    >
                      Cancel
                    </button>
                    <button
                      className="button-secondary"
                      type="button"
                      onClick={() =>
                        setReschedulingId(
                          reschedulingId === appointment.id
                            ? ""
                            : appointment.id,
                        )
                      }
                    >
                      Choose new time
                    </button>
                  </div>
                )}
                {reschedulingId === appointment.id && (
                  <div
                    className="appointment-slot-list"
                    role="group"
                    aria-label="Choose a new appointment time"
                  >
                    {availability
                      .filter(
                        (slot) =>
                          slot.status === "available" &&
                          slot.id !== appointment.availabilityId &&
                          slot.sessionTypes.includes(appointment.sessionType),
                      )
                      .map((slot) => (
                        <button
                          className="appointment-slot"
                          type="button"
                          key={slot.id}
                          onClick={() =>
                            void rescheduleAppointment(appointment.id, slot.id)
                          }
                        >
                          <span>
                            {localDateTime(slot.startTime, slot.timezone)}
                          </span>
                          <small>{slot.timezone}</small>
                        </button>
                      ))}
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}

// API payload fields vary by admin screen; the boundary remains JSON-only.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AdminPayload = Record<string, any>;

function useAdminData(path: string) {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${apiBase}/api/admin${path}`, {
      credentials: "include",
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            response.status === 401 || response.status === 403
              ? "Administrator access is required. Sign in with an authorized admin account."
              : (body.message ?? "Unable to load this information."),
          );
        return body;
      })
      .then((body) => {
        setData(body);
        setError("");
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Unable to load this information.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, reload]);
  return {
    data,
    error,
    loading,
    refresh: () => {
      setLoading(true);
      setReload((value) => value + 1);
    },
  };
}

function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="site-shell page-shell admin-shell">
      <PublicHeader />
      <main className="page-main">
        <section className="page-hero admin-page-hero">
          <p className="eyebrow">PERSPECTIVES · ADMIN</p>
          <h1>Administration workspace</h1>
          <p>
            Manage platform operations, professional reviews and safety reports.
          </p>
        </section>
        <nav
          className="patient-nav admin-nav"
          aria-label="Administrator navigation"
        >
          <NavLink to="/admin/dashboard">
            <LayoutDashboard size={16} /> Dashboard
          </NavLink>
          <NavLink to="/admin/patients">
            <Users size={16} /> Patients
          </NavLink>
          <NavLink to="/admin/psychologists">
            <Users size={16} /> Psychologists
          </NavLink>
          <NavLink to="/admin/verification">
            <ClipboardCheck size={16} /> Verification queue
          </NavLink>
          <NavLink to="/admin/appointments">
            <ClipboardCheck size={16} /> Appointments
          </NavLink>
          <NavLink to="/admin/payments">
            <ClipboardCheck size={16} /> Payments
          </NavLink>
          <NavLink to="/admin/reports">
            <ShieldCheck size={16} /> Reports
          </NavLink>
          <NavLink to="/admin/audit-logs">
            <ScrollText size={16} /> Audit logs
          </NavLink>
          <NavLink to="/admin/crisis-resources">
            <HeartHandshake size={16} /> Crisis resources
          </NavLink>
          <NavLink to="/admin/resources">
            <BookOpen size={16} /> Christian resources
          </NavLink>
          <NavLink to="/admin/settings">
            <SlidersHorizontal size={16} /> Settings
          </NavLink>
        </nav>
        {children}
      </main>
      <PublicFooter />
    </div>
  );
}

function AdminPage({
  page,
}: {
  page:
    "dashboard" | "psychologists" | "verification" | "detail" | "audit-logs";
}) {
  const { applicationId = "" } = useParams();
  const path =
    page === "detail"
      ? `/verification/${encodeURIComponent(applicationId)}`
      : page === "dashboard"
        ? "/dashboard/summary"
        : page === "audit-logs"
          ? "/audit-logs"
          : `/${page}`;
  const { data, error, loading, refresh } = useAdminData(path);
  const [actionStatus, setActionStatus] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const title =
    page === "dashboard"
      ? "Platform overview"
      : page === "psychologists"
        ? "Psychologist applications"
        : page === "audit-logs"
          ? "Administrative audit log"
          : page === "detail"
            ? "Application review"
            : "Verification queue";
  const applications = data?.applications ?? data?.psychologists ?? [];

  async function decide(action: string, notes: string) {
    setActionStatus("Saving decision…");
    setDecisionError("");
    try {
      const response = await fetch(
        `${apiBase}/api/admin/verification/${encodeURIComponent(applicationId)}/${action}`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes }),
        },
      );
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(result.message ?? "Unable to save this decision.");
      setActionStatus(
        `Application status updated to ${result.application.status.replaceAll("_", " ")}.`,
      );
      refresh();
    } catch (reason) {
      setActionStatus("");
      setDecisionError(
        reason instanceof Error
          ? reason.message
          : "Unable to save this decision.",
      );
    }
  }

  return (
    <AdminShell>
      <section className="admin-content" aria-labelledby="admin-title">
        <div className="admin-heading">
          <div>
            <p className="eyebrow">Protected administrator area</p>
            <h2 id="admin-title">{title}</h2>
          </div>
          {page === "verification" && (
            <span className="status-pill">Manual review required</span>
          )}
        </div>
        {loading && (
          <p role="status" className="admin-feedback">
            Loading protected administrator data…
          </p>
        )}
        {error && (
          <div className="notice notice-coral" role="alert">
            <ShieldCheck size={19} />
            <span>{error}</span>
          </div>
        )}
        {error && <AdminSignIn onSignedIn={refresh} />}
        {!loading && !error && page === "dashboard" && (
          <>
            <div className="admin-stat-grid">
              {(
                [
                  ["patients", "Total patients"],
                  ["activePatients", "Active patients"],
                  ["psychologists", "Total psychologists"],
                  ["pendingApplications", "Pending applications"],
                  ["verifiedPsychologists", "Verified psychologists"],
                  ["suspendedPsychologists", "Suspended psychologists"],
                  ["appointments", "Appointments"],
                  ["reports", "Reports"],
                ] as const
              ).map(([key, label]) => (
                <article className="content-card admin-stat" key={key}>
                  <span className="eyebrow">{label}</span>
                  <strong>{String(data?.stats?.[key] ?? 0)}</strong>
                </article>
              ))}
            </div>
            <article className="content-card admin-callout">
              <ClipboardCheck />
              <div>
                <h3>
                  {String(data?.stats?.pendingApplications ?? 0)} applications
                  awaiting review
                </h3>
                <p>
                  Opening an application and every recorded decision is captured
                  in the audit trail.
                </p>
              </div>
              <Link className="button" to="/admin/verification">
                Open review queue <ArrowRight size={16} />
              </Link>
            </article>
            <section
              className="admin-list"
              aria-label="Recent platform activity"
            >
              <h3>Recent platform activity</h3>
              {(data?.recentActivity ?? []).length === 0 && (
                <p>No administrative activity recorded yet.</p>
              )}
              {(data?.recentActivity ?? []).map((entry: AdminPayload) => (
                <article
                  className="content-card admin-audit-row"
                  key={entry.id}
                >
                  <div>
                    <strong>{entry.action.replaceAll("_", " ")}</strong>
                    <p>{entry.entityType.replaceAll("_", " ")}</p>
                  </div>
                  <time>{new Date(entry.createdAt).toLocaleString()}</time>
                </article>
              ))}
            </section>
          </>
        )}
        {!loading &&
          !error &&
          (page === "verification" || page === "psychologists") && (
            <div className="admin-list">
              {applications.length === 0 ? (
                <article className="content-card">
                  <h3>No applications found</h3>
                  <p>New submissions will appear here once received.</p>
                </article>
              ) : (
                applications.map((application: AdminPayload) => (
                  <article
                    className="content-card admin-application"
                    key={application.id}
                  >
                    <div>
                      <p className="eyebrow">
                        {application.status?.replaceAll("_", " ") ??
                          "status unavailable"}
                      </p>
                      <h3>
                        {application.professionalTitle ??
                          "Professional application"}
                      </h3>
                      <p>
                        {application.country ?? "Country not provided"} ·{" "}
                        {application.yearsOfExperience ?? "—"} years’ experience
                      </p>
                      <p>
                        {(application.specializations ?? []).join(" · ") ||
                          "Specializations not provided"}
                      </p>
                    </div>
                    <Link
                      className="text-link"
                      to={`/admin/verification/${encodeURIComponent(application.id)}`}
                    >
                      Review application <ArrowRight size={16} />
                    </Link>
                  </article>
                ))
              )}
            </div>
          )}
        {!loading && !error && page === "detail" && data?.application && (
          <>
            <div className="admin-detail-grid">
              <article className="content-card">
                <p className="eyebrow">Application status</p>
                <h3>{data.application.status.replaceAll("_", " ")}</h3>
                <p>{data.application.professionalTitle}</p>
                {data.psychologist && (
                  <p>
                    {data.psychologist.name} · {data.psychologist.email}
                  </p>
                )}
                <p>{data.application.biography}</p>
                <dl className="admin-facts">
                  {[
                    ["Country", data.application.country],
                    ["License number", data.application.licenseNumber],
                    [
                      "Licensing organization",
                      data.application.licensingOrganization,
                    ],
                    [
                      "Experience",
                      `${data.application.yearsOfExperience ?? "—"} years`,
                    ],
                    [
                      "Languages",
                      (data.application.languages ?? []).join(", "),
                    ],
                    [
                      "Session types",
                      (data.application.sessionTypes ?? []).join(", "),
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value || "Not provided"}</dd>
                    </div>
                  ))}
                </dl>
                <h4>Qualifications</h4>
                <ul>
                  {(data.application.qualifications ?? []).map(
                    (item: AdminPayload, i: number) => (
                      <li key={`${item.degree}-${i}`}>
                        {item.qualification} · {item.degree} ·{" "}
                        {item.institution}
                      </li>
                    ),
                  )}
                </ul>
                <h4>Faith compatibility</h4>
                <p>{data.application.faithCompatibility}</p>
                <p>{data.application.faithIntegrationApproach}</p>
              </article>
              <aside className="admin-review-side">
                <article className="content-card">
                  <p className="eyebrow">Completeness check</p>
                  <h3>
                    {data.application.completeness.complete
                      ? "Information present"
                      : "Information missing"}
                  </h3>
                  {data.application.completeness.missingFields.length ? (
                    <ul>
                      {data.application.completeness.missingFields.map(
                        (field: string) => (
                          <li key={field}>{field}</li>
                        ),
                      )}
                    </ul>
                  ) : (
                    <p>
                      All expected application sections and at least one
                      document are present. This does not establish credential
                      authenticity.
                    </p>
                  )}
                </article>
                <article className="content-card">
                  <p className="eyebrow">Submitted documents</p>
                  <h3>Credential records</h3>
                  {data.credentials.length ? (
                    data.credentials.map((credential: AdminPayload) => (
                      <div className="admin-document" key={credential.id}>
                        <ShieldCheck size={19} />
                        <div>
                          <strong>{credential.credentialType}</strong>
                          <small>
                            {credential.issuingBody ??
                              "Issuing body not provided"}{" "}
                            · {credential.country ?? "Country not provided"} ·{" "}
                            {credential.status}
                          </small>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p>
                      No separate credential records are attached to this
                      application.
                    </p>
                  )}
                  {data.documents.length ? (
                    data.documents.map((doc: AdminPayload) => (
                      <div className="admin-document" key={doc.id}>
                        <FileLabel />
                        <div>
                          <strong>{doc.originalFilename}</strong>
                          <small>
                            {doc.mimeType} · {Math.ceil(doc.sizeBytes / 1024)}{" "}
                            KB · {doc.status.replaceAll("_", " ")}
                          </small>
                        </div>
                        <a
                          className="text-link"
                          href={`${apiBase}/api/admin/verification/documents/${encodeURIComponent(doc.id)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Review
                        </a>
                      </div>
                    ))
                  ) : (
                    <p>
                      No document metadata is available. Uploads stay private
                      and must be independently reviewed.
                    </p>
                  )}
                </article>
              </aside>
            </div>
            <article className="content-card admin-decision">
              <label htmlFor="review-notes">
                Internal review notes / information requested
              </label>
              <textarea
                id="review-notes"
                rows={4}
                maxLength={2000}
                placeholder="Record concise, professional notes. Do not include unnecessary patient information."
              />
              <div className="admin-actions">
                {[
                  ["start-review", "Mark under review"],
                  ["request-information", "Request information"],
                  ["approve", "Approve"],
                  ["reject", "Reject"],
                  ["suspend", "Suspend"],
                ].map(([action, label]) => (
                  <button
                    className={
                      action === "approve"
                        ? "button"
                        : "button button-secondary"
                    }
                    key={action}
                    onClick={() => {
                      const notes =
                        (
                          document.getElementById(
                            "review-notes",
                          ) as HTMLTextAreaElement | null
                        )?.value ?? "";
                      void decide(action, notes);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {actionStatus && (
                <p className="form-status" role="status">
                  {actionStatus}
                </p>
              )}
              {decisionError && (
                <p className="form-status" role="alert">
                  {decisionError}
                </p>
              )}
            </article>
          </>
        )}
        {!loading && !error && page === "audit-logs" && (
          <div className="admin-list">
            {(data?.auditLogs ?? []).map((entry: AdminPayload) => (
              <article className="content-card admin-audit-row" key={entry.id}>
                <div>
                  <strong>{entry.action.replaceAll("_", " ")}</strong>
                  <p>
                    {entry.entityType} · {entry.entityId}
                  </p>
                </div>
                <time>{new Date(entry.createdAt).toLocaleString()}</time>
              </article>
            ))}
          </div>
        )}
      </section>
    </AdminShell>
  );
}

function FileLabel() {
  return (
    <span className="admin-file-icon" aria-hidden="true">
      PDF
    </span>
  );
}

function AdminSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form-card admin-sign-in"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        const fields = new FormData(event.currentTarget);
        try {
          const response = await fetch(`${apiBase}/api/auth/login`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: fields.get("email"),
              password: fields.get("password"),
            }),
          });
          const result = await response.json().catch(() => ({}));
          if (!response.ok)
            throw new Error(result.message ?? "Unable to sign in.");
          if (result.user?.role !== "admin")
            throw new Error(
              "This area is restricted to administrator accounts.",
            );
          onSignedIn();
        } catch (reason) {
          setMessage(
            reason instanceof Error ? reason.message : "Unable to sign in.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Administrator sign in</h3>
      <p>
        Use the administrator account created through the secure bootstrap
        process.
      </p>
      <label>
        Email
        <input autoComplete="username" required type="email" name="email" />
      </label>
      <label>
        Password
        <input
          autoComplete="current-password"
          required
          type="password"
          name="password"
        />
      </label>
      <button className="button" disabled={busy} type="submit">
        {busy ? "Signing in…" : "Sign in securely"}
      </button>
      {message && (
        <p role="alert" className="form-status">
          {message}
        </p>
      )}
    </form>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <main className="page-main" role="status">
              <UiState kind="loading" title="Loading your page…" />
            </main>
          }
        >
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<StaticPage page="about" />} />
            <Route
              path="/how-it-works"
              element={<StaticPage page="how-it-works" />}
            />
            <Route
              path="/psychologists"
              element={<StaticPage page="psychologists" />}
            />
            <Route
              path="/psychologists/:id"
              element={<PsychologistProfilePage />}
            />
            <Route path="/resources" element={<ChristianResourcesPage />} />
            <Route path="/resources/:id" element={<ChristianResourcesPage />} />
            <Route
              path="/safety"
              element={
                <PublicSafetyLayout>
                  <SafetyPage />
                </PublicSafetyLayout>
              }
            />
            <Route
              path="/crisis-support"
              element={
                <PublicSafetyLayout>
                  <CrisisSupportPage />
                </PublicSafetyLayout>
              }
            />
            <Route path="/contact" element={<StaticPage page="contact" />} />
            <Route path="/faq" element={<StaticPage page="faq" />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/login" element={<StaticPage page="login" />} />
            <Route path="/register" element={<StaticPage page="register" />} />
            <Route
              path="/join-as-psychologist"
              element={<StaticPage page="join-as-psychologist" />}
            />
            <Route
              path="/patient/dashboard"
              element={
                <PatientAccessGate>
                  <PatientPage page="dashboard" />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/profile"
              element={
                <PatientAccessGate>
                  <PatientPage page="profile" />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/connections"
              element={
                <PatientAccessGate stage="intake">
                  <PatientConnectionsPage />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/onboarding"
              element={
                <PatientAccessGate stage="onboarding">
                  <PatientPage page="onboarding" />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/intake"
              element={
                <PatientAccessGate stage="intake">
                  <PatientIntakePage />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/settings"
              element={
                <PatientAccessGate>
                  <PatientPage page="settings" />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/appointments"
              element={
                <PatientAccessGate>
                  <PatientAppointmentsPage />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/messages"
              element={
                <PatientAccessGate>
                  <MessagingPage role="patient" />
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/payments"
              element={
                <PatientAccessGate>
                  <PatientShell>
                    <PaymentsPage key="patient" mode="patient" />
                  </PatientShell>
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/checkout/:appointmentId"
              element={
                <PatientAccessGate>
                  <PatientShell>
                    <PaymentsPage key="checkout" mode="checkout" />
                  </PatientShell>
                </PatientAccessGate>
              }
            />
            <Route
              path="/patient/payments/:paymentId/receipt"
              element={
                <PatientAccessGate>
                  <PatientShell>
                    <PaymentsPage key="receipt" mode="receipt" />
                  </PatientShell>
                </PatientAccessGate>
              }
            />
            <Route
              path="/psychologist/dashboard"
              element={
                <PsychologistAccessGate>
                  <PsychologistDashboardPage />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/messages"
              element={
                <PsychologistAccessGate>
                  <MessagingPage role="psychologist" />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/earnings"
              element={
                <PsychologistAccessGate>
                  <div className="site-shell page-shell">
                    <PublicHeader />
                    <main className="page-main">
                      <PsychologistNav />
                      <PaymentsPage mode="earnings" />
                    </main>
                    <PublicFooter />
                  </div>
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/requests"
              element={
                <PsychologistAccessGate>
                  <PsychologistMessageRequestsPage />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/profile"
              element={
                <PsychologistAccessGate>
                  <PsychologistProfileEditorPage />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/appointments"
              element={
                <PsychologistAccessGate>
                  <PsychologistSchedulingPage />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/application"
              element={
                <PsychologistAccessGate>
                  <PsychologistApplicationPage />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/psychologist/availability"
              element={
                <PsychologistAccessGate>
                  <PsychologistSchedulingPage availabilityOnly />
                </PsychologistAccessGate>
              }
            />
            <Route
              path="/admin/dashboard"
              element={<AdminPage page="dashboard" />}
            />
            <Route
              path="/admin/patients"
              element={
                <AdminShell>
                  <AdminOperationsPage key="patients" page="patients" />
                </AdminShell>
              }
            />
            <Route
              path="/admin/appointments"
              element={
                <AdminShell>
                  <AdminOperationsPage key="appointments" page="appointments" />
                </AdminShell>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <AdminShell>
                  <PaymentsPage mode="admin" />
                </AdminShell>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <AdminShell>
                  <AdminOperationsPage key="settings" page="settings" />
                </AdminShell>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <AdminShell>
                  <AdminModerationPage />
                </AdminShell>
              }
            />
            <Route
              path="/admin/psychologists"
              element={<AdminPage page="psychologists" />}
            />
            <Route
              path="/admin/verification"
              element={<AdminPage page="verification" />}
            />
            <Route
              path="/admin/verification/:applicationId"
              element={<AdminPage page="detail" />}
            />
            <Route
              path="/admin/audit-logs"
              element={<AdminPage page="audit-logs" />}
            />
            <Route
              path="/admin/resources"
              element={
                <AdminShell>
                  <AdminChristianResourcesPage />
                </AdminShell>
              }
            />
            <Route
              path="/admin/moderation"
              element={
                <AdminShell>
                  <AdminModerationPage />
                </AdminShell>
              }
            />
            <Route
              path="/admin/crisis-resources"
              element={
                <AdminShell>
                  <CrisisResourceAdminPage />
                </AdminShell>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}
