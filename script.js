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
