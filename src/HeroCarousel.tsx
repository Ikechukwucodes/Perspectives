import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
const slides = [
  {
    src: "/images/perspectives-hero.avif",
    alt: "A client speaking with a mental health professional in a counseling session",
    title: "A space to be heard",
    description: "Professional support, at your pace",
  },
  {
    src: "/images/hero-support-session.jpg",
    alt: "A patient speaking with a counselor during a private support session",
    title: "Support that listens",
    description: "A thoughtful conversation, centered on you",
  },
  {
    src: "/images/hero-therapy-conversation.jpg",
    alt: "A psychologist and client having a supportive therapy conversation",
    title: "Care through conversation",
    description: "Explore the next step that feels right",
  },
];

const AUTO_ADVANCE_MS = 4500;
const SWIPE_THRESHOLD_PX = 44;

function prefersReducedMotion() {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

export function HeroCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touching, setTouching] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const touchStartX = useRef<number | null>(null);

  const selectSlide = (index: number) => {
    setActiveIndex((index + slides.length) % slides.length);
  };

  useEffect(() => {
    if (hovered || focused || touching || prefersReducedMotion()) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [hovered, focused, touching]);

  const handlePointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (
      event.pointerType !== "mouse" ||
      prefersReducedMotion() ||
      !stageRef.current
    )
      return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    stageRef.current.style.setProperty("--tilt-x", `${vertical * -5}deg`);
    stageRef.current.style.setProperty("--tilt-y", `${horizontal * 7}deg`);
  };

  const resetTilt = () => {
    stageRef.current?.style.setProperty("--tilt-x", "0deg");
    stageRef.current?.style.setProperty("--tilt-y", "0deg");
  };

  const handleTouchEnd = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType !== "touch" || touchStartX.current === null) return;
    const distance = event.clientX - touchStartX.current;
    if (Math.abs(distance) >= SWIPE_THRESHOLD_PX) {
      selectSlide(activeIndex + (distance < 0 ? 1 : -1));
    }
    touchStartX.current = null;
    setTouching(false);
  };

  return (
    <figure
      className="hero-photo"
      role="group"
      aria-roledescription="carousel"
      aria-label="Professional care and support"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        setHovered(false);
        resetTilt();
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "touch") {
          touchStartX.current = event.clientX;
          setTouching(true);
        }
      }}
      onPointerUp={handleTouchEnd}
      onPointerCancel={() => {
        touchStartX.current = null;
        setTouching(false);
      }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
        }
      }}
    >
      <div className="hero-float">
        <div className="hero-stage" ref={stageRef}>
          {slides.map((slide, index) => {
            const rawOffset = index - activeIndex;
            const offset =
              rawOffset > slides.length / 2
                ? rawOffset - slides.length
                : rawOffset < -slides.length / 2
                  ? rawOffset + slides.length
                  : rawOffset;
            const distance = Math.abs(offset);
            const transform =
              distance === 0
                ? "translate3d(0, 0, 72px) rotateY(0deg) rotateZ(0deg) scale(1)"
                : `translate3d(${offset * 23}%, 12px, -${distance * 52}px) rotateY(${offset * -17}deg) rotateZ(${offset * 1.2}deg) scale(${distance === 1 ? 0.86 : 0.72})`;

            return (
              <button
                className="hero-slide"
                type="button"
                key={slide.src}
                aria-label={`Show slide ${index + 1}: ${slide.title}`}
                aria-pressed={activeIndex === index}
                onClick={() => selectSlide(index)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse" && index !== activeIndex) {
                    selectSlide(index);
                  }
                }}
                style={{
                  transform,
                  opacity: distance === 0 ? 1 : distance === 1 ? 0.78 : 0.34,
                  zIndex: slides.length - distance,
                  filter: distance === 0 ? "saturate(1)" : "saturate(0.82)",
                }}
              >
                <img
                  src={slide.src}
                  alt={slide.alt}
                  loading="eager"
                  decoding="async"
                  fetchPriority={index === 0 ? "high" : "low"}
                />
                <span className="hero-card-shade" aria-hidden="true" />
                <span className="hero-photo-caption">
                  <strong>{slide.title}</strong>
                  <small>{slide.description}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
