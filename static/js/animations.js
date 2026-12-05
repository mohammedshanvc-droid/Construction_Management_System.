// Fade-in on scroll
const revealElements = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.15 }
    );
    revealElements.forEach((el) => observer.observe(el));
} else {
    revealElements.forEach((el) => el.classList.add("visible"));
}

// Navigation background change on scroll
const nav = document.querySelector(".topnav");
const hero = document.querySelector(".hero");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let ticking = false;

window.addEventListener(
    "scroll",
    () => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                const y = window.scrollY;
                if (nav) nav.classList.toggle("scrolled", y > 60);
                if (hero && !reduceMotion) {
                    hero.style.backgroundPosition = `center calc(50% + ${y * 0.35}px)`;
                }
                ticking = false;
            });
            ticking = true;
        }
    },
    { passive: true }
);