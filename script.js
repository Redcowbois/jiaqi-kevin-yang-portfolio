(function () {
    let stayed = false;
    let visibleMs = 0;
    let lastTick = Date.now();

    function markEngaged(reason) {
        if (stayed || !window.umami) return;
        stayed = true;
        window.umami.track('Engaged Read (10s)', { trigger: reason });
    }

    // trigger once after 10 seconds of active foreground viewing
    const timer = setInterval(function () {
        if (stayed) {
        clearInterval(timer);
        return;
        }
        if (document.visibilityState === 'visible') {
        visibleMs += Date.now() - lastTick;
        if (visibleMs >= 10000) {
            markEngaged('10s_active');
            clearInterval(timer);
        }
        }
        lastTick = Date.now();
    }, 1000);
})();

(function () {
    function trackEvent(name, data) {
        if (!window.umami) return false;
        if (data) {
            window.umami.track(name, data);
        } else {
            window.umami.track(name);
        }
        return true;
    }

    const sidebarToc = document.querySelector('.sidebar-toc');
    const mobileToc = document.querySelector('.projects-toc-mobile');

    // Dynamically populate sidebar and mobile project lists from #projects .project
    const projectEls = Array.from(document.querySelectorAll('#projects .project'));
    const projects = projectEls
        .map(function (el) {
            const heading = el.querySelector('h3');
            if (!heading) return null;
            const title = heading.textContent.trim();
            if (!el.id) {
                el.id = title
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
            }
            return {
                id: el.id,
                title: title,
                shortTitle: el.getAttribute('data-toc-label') || title
            };
        })
        .filter(Boolean);

    const sidebarProjectList = document.querySelector('.sidebar-toc .toc-sublist');
    if (sidebarProjectList) {
        sidebarProjectList.textContent = '';
        projects.forEach(function (project) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = '#' + project.id;
            a.className = 'toc-link';
            a.textContent = project.shortTitle;
            li.appendChild(a);
            sidebarProjectList.appendChild(li);
        });
    }

    if (mobileToc) {
        const mobileSummary = mobileToc.querySelector('summary');
        const mobileList = mobileToc.querySelector('ul');
        if (mobileSummary) {
            mobileSummary.textContent = 'Jump to a project (' + projects.length + ')';
        }
        if (mobileList) {
            mobileList.textContent = '';
            projects.forEach(function (project) {
                const li = document.createElement('li');
                const a = document.createElement('a');
                a.href = '#' + project.id;
                a.textContent = project.title;
                li.appendChild(a);
                mobileList.appendChild(li);
            });
        }
    }

    const tocLinks = Array.from(document.querySelectorAll('.sidebar-toc .toc-link'));
    const targets = tocLinks
        .map(function (link) {
            const id = link.getAttribute('href').slice(1);
            const el = document.getElementById(id);
            return el ? { id: id, el: el, link: link } : null;
        })
        .filter(Boolean);

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const backToTopBtn = document.getElementById('back-to-top');

    if (sidebarToc) {
        sidebarToc.addEventListener('click', function (event) {
            const link = event.target.closest('a.toc-link');
            if (!link) return;
            trackEvent('Sidebar: Click', {
                target: link.textContent.trim(),
                id: link.getAttribute('href').slice(1)
            });
        });
    }

    if (mobileToc) {
        mobileToc.addEventListener('toggle', function () {
            if (mobileToc.open) {
                trackEvent('Mobile TOC: Open');
            }
        });

        mobileToc.addEventListener('click', function (event) {
            const link = event.target.closest('a');
            if (!link) return;
            trackEvent('Mobile TOC: Click', {
                target: link.textContent.trim(),
                id: link.getAttribute('href').slice(1)
            });
            mobileToc.open = false;
        });
    }

    if (backToTopBtn) {
        backToTopBtn.addEventListener('click', function () {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        });
    }

    const scrollMilestones = [25, 50, 75, 90, 100];
    const reachedMilestones = {};

    const sectionMilestones = [
        { id: 'about', label: 'About' },
        { id: 'experience', label: 'Experiences' },
        { id: 'projects', label: 'Projects' },
        { id: 'education', label: 'Education' },
        { id: 'leadership', label: 'Leadership' }
    ]
        .map(function (item) {
            const el = document.getElementById(item.id);
            return el ? { key: item.id, el: el, label: item.label } : null;
        })
        .filter(Boolean);

    if (projectEls.length >= 2) {
        const halfProjectEl = projectEls[Math.floor(projectEls.length / 2)];
        const projectsIdx = sectionMilestones.findIndex(function (m) {
            return m.key === 'projects';
        });
        const halfMilestone = {
            key: 'projects-half',
            el: halfProjectEl,
            label: 'Projects (50%)'
        };
        if (projectsIdx !== -1) {
            sectionMilestones.splice(projectsIdx + 1, 0, halfMilestone);
        } else {
            sectionMilestones.push(halfMilestone);
        }
    }

    const reachedSections = {};

    let ticking = false;

    function updateOnScroll() {
        ticking = false;

        if (backToTopBtn) {
            backToTopBtn.classList.toggle('visible', window.scrollY > 350);
        }

        const scrollBottom = window.innerHeight + window.scrollY;
        const docHeight = document.documentElement.scrollHeight;
        const atBottom = scrollBottom >= docHeight - 10;

        const scrollable = docHeight - window.innerHeight;
        if (scrollable > 0) {
            const pct = atBottom ? 100 : Math.round((window.scrollY / scrollable) * 100);
            for (let m = 0; m < scrollMilestones.length; m++) {
                const depth = scrollMilestones[m];
                if (pct >= depth && !reachedMilestones[depth]) {
                    if (trackEvent('Scroll Depth', { depth: depth + '%' })) {
                        reachedMilestones[depth] = true;
                    }
                }
            }
        }

        const reachLine = window.innerHeight * 0.75;
        for (let s = 0; s < sectionMilestones.length; s++) {
            const milestone = sectionMilestones[s];
            if (reachedSections[milestone.key]) continue;
            if (atBottom || milestone.el.getBoundingClientRect().top <= reachLine) {
                if (trackEvent('Section: Reached', { section: milestone.label })) {
                    reachedSections[milestone.key] = true;
                }
            }
        }

        if (targets.length === 0) return;

        let activeId = targets[0].id;

        if (scrollBottom >= docHeight - 10) {
            activeId = targets[targets.length - 1].id;
        } else {
            const offset = Math.min(window.innerHeight * 0.38, 360);
            for (let i = 0; i < targets.length; i++) {
                if (targets[i].el.getBoundingClientRect().top <= offset) {
                    activeId = targets[i].id;
                }
            }
        }

        for (let i = 0; i < targets.length; i++) {
            const isActive = targets[i].id === activeId;
            targets[i].link.classList.toggle('active', isActive);
            if (isActive) {
                targets[i].link.setAttribute('aria-current', 'location');
            } else {
                targets[i].link.removeAttribute('aria-current');
            }
        }
    }

    function requestUpdate() {
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(updateOnScroll);
        }
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    updateOnScroll();

    // Project Galleries (caption bar + prev/next + keyboard + lightbox)
    const galleries = Array.from(document.querySelectorAll('.project-gallery'));

    let lightbox = null;
    let lightboxImg = null;
    let lightboxCaption = null;
    let lightboxControls = null;
    let lightboxCounter = null;

    let activeLightboxState = null;

    function updateLightboxSlide(state) {
        if (!state || !lightboxImg || !lightboxCaption) return;
        const slide = state.slides[state.index];
        const img = slide && slide.querySelector('img');
        if (!img) return;
        lightboxImg.src = img.currentSrc || img.src;
        lightboxImg.alt = img.alt;
        lightboxCaption.textContent = slide.getAttribute('data-caption') || img.alt;
        const multiSlide = state.slides.length > 1;
        if (lightboxControls) {
            lightboxControls.hidden = !multiSlide;
        }
        if (lightboxCounter && multiSlide) {
            lightboxCounter.textContent = (state.index + 1) + ' / ' + state.slides.length;
        }
    }

    function ensureLightbox() {
        if (lightbox) return lightbox;
        lightbox = document.createElement('dialog');
        lightbox.className = 'gallery-lightbox';
        lightbox.setAttribute('aria-label', 'Image preview');
        lightbox.innerHTML =
            '<div class="gallery-lightbox-inner">' +
                '<img alt="">' +
                '<div class="gallery-lightbox-footer">' +
                    '<p class="gallery-lightbox-caption"></p>' +
                    '<div class="gallery-lightbox-actions">' +
                        '<div class="gallery-controls gallery-lightbox-controls">' +
                            '<button type="button" class="gallery-btn gallery-lightbox-prev" aria-label="Previous slide">&#8249;</button>' +
                            '<span class="gallery-lightbox-counter" aria-live="polite"></span>' +
                            '<button type="button" class="gallery-btn gallery-lightbox-next" aria-label="Next slide">&#8250;</button>' +
                        '</div>' +
                        '<button type="button" class="gallery-lightbox-close" aria-label="Close preview">Close</button>' +
                    '</div>' +
                '</div>' +
            '</div>';
        document.body.appendChild(lightbox);
        lightboxImg = lightbox.querySelector('img');
        lightboxCaption = lightbox.querySelector('.gallery-lightbox-caption');
        lightboxControls = lightbox.querySelector('.gallery-lightbox-controls');
        lightboxCounter = lightbox.querySelector('.gallery-lightbox-counter');
        lightbox.querySelector('.gallery-lightbox-prev').addEventListener('click', function () {
            if (!activeLightboxState || activeLightboxState.slides.length < 2) return;
            activeLightboxState.goTo(activeLightboxState.index - 1);
            updateLightboxSlide(activeLightboxState);
        });
        lightbox.querySelector('.gallery-lightbox-next').addEventListener('click', function () {
            if (!activeLightboxState || activeLightboxState.slides.length < 2) return;
            activeLightboxState.goTo(activeLightboxState.index + 1);
            updateLightboxSlide(activeLightboxState);
        });
        lightbox.querySelector('.gallery-lightbox-close').addEventListener('click', function () {
            lightbox.close();
        });
        lightbox.addEventListener('click', function (e) {
            if (e.target === lightbox) lightbox.close();
        });
        lightbox.addEventListener('keydown', function (e) {
            if (!activeLightboxState || activeLightboxState.slides.length < 2) return;
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                activeLightboxState.goTo(activeLightboxState.index - 1);
                updateLightboxSlide(activeLightboxState);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                activeLightboxState.goTo(activeLightboxState.index + 1);
                updateLightboxSlide(activeLightboxState);
            }
        });
        lightbox.addEventListener('close', function () {
            activeLightboxState = null;
        });
        return lightbox;
    }

    galleries.forEach(function (gallery) {
        const viewport = gallery.querySelector('.gallery-viewport');
        const slides = Array.from(gallery.querySelectorAll('.gallery-slide'));
        const captionEl = gallery.querySelector('.gallery-caption');
        const prevBtn = gallery.querySelector('.gallery-prev');
        const nextBtn = gallery.querySelector('.gallery-next');
        if (!viewport || slides.length === 0) return;

        const projectId = (gallery.closest('.project') || {}).id || '';
        let currentIndex = 0;
        let programmaticTargetLeft = null;
        let programmaticTimer = null;

        function syncCaption(idx) {
            currentIndex = Math.max(0, Math.min(slides.length - 1, idx));
            const slide = slides[currentIndex];
            const caption = slide.getAttribute('data-caption') || '';
            if (captionEl) captionEl.textContent = caption;
            if (activeLightboxState && activeLightboxState.gallery === gallery) {
                activeLightboxState.index = currentIndex;
            }
        }

        function goTo(idx) {
            const target = ((idx % slides.length) + slides.length) % slides.length;
            const targetLeft = target * viewport.clientWidth;
            if (programmaticTimer) clearTimeout(programmaticTimer);
            programmaticTargetLeft = reduceMotion ? null : targetLeft;
            if (!reduceMotion) {
                programmaticTimer = setTimeout(function () {
                    programmaticTargetLeft = null;
                }, 600);
            }
            viewport.scrollTo({
                left: targetLeft,
                behavior: reduceMotion ? 'auto' : 'smooth'
            });
            syncCaption(target);
            trackEvent('Gallery: Navigate', { project: projectId, slide: target + 1 });
        }

        if (prevBtn) prevBtn.addEventListener('click', function () { goTo(currentIndex - 1); });
        if (nextBtn) nextBtn.addEventListener('click', function () { goTo(currentIndex + 1); });

        gallery.addEventListener('keydown', function (e) {
            if (!gallery.open || slides.length < 2) return;
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                goTo(currentIndex - 1);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                goTo(currentIndex + 1);
            }
        });

        const toggleLabelEl = gallery.querySelector('.gallery-toggle-label');
        const closedLabel = 'Gallery (' + slides.length + ')';
        if (toggleLabelEl) {
            toggleLabelEl.textContent = gallery.open ? 'Hide gallery' : closedLabel;
        }
        gallery.addEventListener('toggle', function () {
            if (toggleLabelEl) {
                toggleLabelEl.textContent = gallery.open ? 'Hide gallery' : closedLabel;
            }
            if (gallery.open) {
                syncCaption(currentIndex);
            }
        });

        let scrollTimer = null;
        viewport.addEventListener('scroll', function () {
            if (programmaticTargetLeft !== null) {
                if (Math.abs(viewport.scrollLeft - programmaticTargetLeft) <= 2) {
                    programmaticTargetLeft = null;
                    if (programmaticTimer) clearTimeout(programmaticTimer);
                }
                return;
            }
            if (scrollTimer) clearTimeout(scrollTimer);
            scrollTimer = setTimeout(function () {
                const w = viewport.clientWidth;
                if (w > 0) syncCaption(Math.round(viewport.scrollLeft / w));
            }, 60);
        }, { passive: true });

        function openSlideLightbox(idx) {
            const dlg = ensureLightbox();
            activeLightboxState = { gallery: gallery, slides: slides, index: idx, goTo: goTo };
            updateLightboxSlide(activeLightboxState);
            dlg.showModal();
            const img = slides[idx].querySelector('img');
            trackEvent('Gallery: Zoom', { project: projectId, src: img ? img.getAttribute('src') : '' });
        }

        slides.forEach(function (slide, idx) {
            const img = slide.querySelector('img');
            if (!img) return;
            img.setAttribute('tabindex', '0');
            img.setAttribute('role', 'button');
            img.addEventListener('click', function () {
                openSlideLightbox(idx);
            });
            img.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openSlideLightbox(idx);
                }
            });
        });

        syncCaption(0);
    });
})();
