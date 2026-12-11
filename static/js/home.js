
document.addEventListener("DOMContentLoaded", function () {

    // Scroll reveal animation
    const revealElements = document.querySelectorAll(
        ".section-heading, .about-image, .about-content, .project-card, .service-card, .process-card, .contact-content"
    );

    revealElements.forEach(function (element) {
        element.classList.add("reveal");
    });

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver(
            function (entries, observer) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            {
                threshold: 0.12,
                rootMargin: "0px 0px -40px 0px"
            }
        );

        revealElements.forEach(function (element) {
            observer.observe(element);
        });
    } else {
        revealElements.forEach(function (element) {
            element.classList.add("visible");
        });
    }

    // Active navigation link
    const navLinks = document.querySelectorAll(".nav-links a");

    function updateActiveLink() {
        const currentHash = window.location.hash || "#home";

        navLinks.forEach(function (link) {
            link.classList.remove("active");

            if (link.getAttribute("href") === currentHash) {
                link.classList.add("active");
            }
        });
    }

    navLinks.forEach(function (link) {
        link.addEventListener("click", function () {
            const target = link.getAttribute("href");

            if (target && target.startsWith("#")) {
                navLinks.forEach(function (item) {
                    item.classList.remove("active");
                });

                link.classList.add("active");
            }
        });
    });

    window.addEventListener("hashchange", updateActiveLink);
    updateActiveLink();

    // Update footer year
    const yearElement = document.querySelector("#current-year");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }


    document.querySelectorAll('a[href^="#"]').forEach(function (link) {
        link.addEventListener("click", function (event) {
            const targetId = link.getAttribute("href");

            if (!targetId || targetId === "#") {
                return;
            }

            const targetElement = document.querySelector(targetId);

            if (targetElement) {
                event.preventDefault();

                targetElement.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });

                history.replaceState(null, "", targetId);
            }
        });
    });

});
